"""Modelo simulado para testar a interface do Codemega sem gastar cota: um servidor no formato OpenAI
(/v1/chat/completions, com streaming) que segue um roteiro fixo — monta um plano, cria um arquivo, roda um
comando, conclui o plano e responde. Cada passo demora alguns segundos, para dar tempo de ver o painel ao vivo.

    python -I -X utf8 codemega/dev-modelo-simulado.py            (porta 5055)

No codemega.json do projeto de teste:
    "providers": {"simulado": {"name": "Simulado", "package": "@ai-sdk/openai-compatible",
                               "settings": {"baseURL": "http://127.0.0.1:5055/v1", "apiKey": "teste"},
                               "models": {"roteiro": {"name": "Roteiro de teste", "capabilities": {"tools": true}}}}}
    "model": "simulado/roteiro", "experimental": {"todo": true}
"""
import json
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA = int(sys.argv[1]) if len(sys.argv) > 1 else 5055
ESPERA = 2.5  # segundos "pensando" antes de cada passo

PLANO = ["Entender o pedido", "Criar o relatório", "Conferir a pasta", "Resumir o que foi feito"]


def plano(feitos, atual):
    return {"todos": [{"content": t, "status": "completed" if i < feitos else "in_progress" if i == atual else "pending"}
                      for i, t in enumerate(PLANO)]}


ROTEIRO = [
    ("Vou montar um plano.", "todowrite", plano(1, 1)),
    ("Criando o relatório.", "write", {"path": "relatorio-teste.md",
                                        "content": "# Relatório de teste\n\nCriado pelo modelo simulado do Codemega.\n"}),
    ("Conferindo a pasta.", "shell", {"command": "dir"}),
    ("Fechando o plano.", "todowrite", plano(4, -1)),
]
FINAL = "Pronto! Criei `relatorio-teste.md`, conferi a pasta e concluí as 4 etapas do plano."


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path.rstrip("/").endswith("/models"):
            self._json({"object": "list", "data": [{"id": "roteiro", "object": "model"}]})
        else:
            self.send_error(404)

    def do_POST(self):
        corpo = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        mensagens = corpo.get("messages", [])
        if corpo.get("model") == "cheio":  # simula um provedor sem cota: testa a troca automática de modelo
            erro = json.dumps({"error": {"message": "Rate limit exceeded: free-models-per-day", "code": 429}}).encode()
            self.send_response(429)
            self.send_header("Content-Type", "application/json")
            self.send_header("Retry-After", "20")
            self.send_header("Content-Length", str(len(erro)))
            self.end_headers()
            self.wfile.write(erro)
            return
        if not corpo.get("tools"):  # título da sessão e outros pedidos sem ferramentas
            return self._stream([self._texto("Teste do painel Produção")], "stop")
        # Conta só os passos depois do último pedido do usuário: cada pedido roda o roteiro inteiro de novo.
        # Avisos do sistema e de funcionários que terminaram chegam como "user" (<system-update>, <subagent …>):
        # não são pedido novo.
        def aviso(m):
            texto = str(m.get("content")).lstrip().removeprefix("[{'type': 'text', 'text': '")
            return texto.startswith(("<system-update>", "<subagent"))

        ultimo_pedido = max((i for i, m in enumerate(mensagens) if m.get("role") == "user" and not aviso(m)), default=-1)
        # Um funcionário (subagente) segue o roteiro normal, mesmo que tenha herdado o modelo "equipe".
        funcionario = any(m.get("role") == "user" and "You are a subagent" in str(m.get("content")) for m in mensagens)
        passo = sum(1 for m in mensagens[ultimo_pedido + 1:] if m.get("role") == "tool")
        if "--depurar" in sys.argv:
            papeis = [(m.get("role"), str(m.get("content"))[:40]) for m in mensagens]
            print(f"modelo={corpo.get('model')} passo={passo} mensagens={papeis}", flush=True)
        time.sleep(ESPERA)
        if corpo.get("model") == "equipe" and not funcionario:  # delega duas tarefas ao mesmo tempo: testa o paralelo
            if passo == 0:
                chamadas = [{"index": i, "id": f"call_eq{i}", "type": "function",
                             "function": {"name": "subagent", "arguments": json.dumps(
                                 {"agent": "general", "description": f"Tarefa {nome}", "prompt": f"Faça a tarefa {nome}.",
                                  "background": True}, ensure_ascii=False)}}
                            for i, nome in enumerate(["A", "B"])]
                return self._stream([self._texto("Vou dividir em duas tarefas, ao mesmo tempo.\n"),
                                     {"tool_calls": chamadas}], "tool_calls")
            return self._stream([self._texto("A equipe está trabalhando; quando as duas tarefas terminarem, eu junto.")], "stop")
        if passo < len(ROTEIRO):
            fala, ferramenta, argumentos = ROTEIRO[passo]
            chamada = {"index": 0, "id": f"call_{passo}", "type": "function",
                       "function": {"name": ferramenta, "arguments": json.dumps(argumentos, ensure_ascii=False)}}
            return self._stream([self._texto(fala + "\n"), {"tool_calls": [chamada]}], "tool_calls")
        return self._stream([self._texto(FINAL)], "stop")

    @staticmethod
    def _texto(texto):
        return {"content": texto}

    def _json(self, dados):
        b = json.dumps(dados).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _stream(self, deltas, fim):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()

        def enviar(dados):
            self.wfile.write(f"data: {json.dumps(dados, ensure_ascii=False)}\n\n".encode())
            self.wfile.flush()

        base = {"id": "sim", "object": "chat.completion.chunk", "created": int(time.time()), "model": "roteiro"}
        for i, delta in enumerate(deltas):
            enviar({**base, "choices": [{"index": 0, "delta": ({"role": "assistant"} if i == 0 else {}) | delta,
                                          "finish_reason": None}]})
            time.sleep(0.3)
        enviar({**base, "choices": [{"index": 0, "delta": {}, "finish_reason": fim}]})
        enviar({**base, "choices": [], "usage": {"prompt_tokens": 1200, "completion_tokens": 80, "total_tokens": 1280}})
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()


if __name__ == "__main__":
    print(f"Modelo simulado em http://127.0.0.1:{PORTA}/v1", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORTA), Handler).serve_forever()
