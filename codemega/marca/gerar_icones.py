"""Gera o ícone do Codemega e grava nos tamanhos que o app de desktop usa.

    python -I -X utf8 codemega/marca/gerar_icones.py

Desenho: quadrado arredondado em degradê (roxo → ciano), um "C" grosso e uma estrela de quatro pontas.
Substitui os ícones de packages/desktop/icons/{dev,beta,prod} (mesmos nomes de arquivo do original).
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

RAIZ = Path(__file__).resolve().parents[2]
ICONES = RAIZ / "packages" / "desktop" / "icons"
MARCA = Path(__file__).resolve().parent
LADO = 1024
ESCALA = 4  # desenha 4x maior e reduz, para bordas lisas


def degrade(lado, cor1, cor2):
    img = Image.new("RGBA", (lado, lado))
    px = img.load()
    for y in range(lado):
        for x in range(lado):
            t = (x + y) / (2 * (lado - 1))
            px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(cor1, cor2)) + (255,)
    return img


def estrela(draw, cx, cy, r, cor):
    pontos = []
    for i in range(8):
        ang = math.pi / 4 * i - math.pi / 2
        raio = r if i % 2 == 0 else r * 0.28
        pontos.append((cx + raio * math.cos(ang), cy + raio * math.sin(ang)))
    draw.polygon(pontos, fill=cor)


def icone():
    g = LADO * ESCALA
    fundo = degrade(256, (124, 58, 237), (6, 182, 212)).resize((g, g), Image.BICUBIC)
    mascara = Image.new("L", (g, g), 0)
    ImageDraw.Draw(mascara).rounded_rectangle((0, 0, g - 1, g - 1), radius=int(g * 0.22), fill=255)
    img = Image.new("RGBA", (g, g), (0, 0, 0, 0))
    img.paste(fundo, (0, 0), mascara)

    camada = Image.new("RGBA", (g, g), (0, 0, 0, 0))
    d = ImageDraw.Draw(camada)
    margem, grossura = g * 0.2, g * 0.13
    caixa = (margem, margem, g - margem, g - margem)
    d.arc(caixa, start=40, end=320, fill=(255, 255, 255, 255), width=int(grossura))
    # pontas arredondadas do "C"
    cx = cy = g / 2
    raio = (g - 2 * margem) / 2 - grossura / 2
    for ang in (40, 320):
        x = cx + raio * math.cos(math.radians(ang))
        y = cy + raio * math.sin(math.radians(ang))
        d.ellipse((x - grossura / 2, y - grossura / 2, x + grossura / 2, y + grossura / 2), fill=(255, 255, 255, 255))
    estrela(d, g * 0.73, g * 0.5, g * 0.12, (255, 236, 160, 255))

    sombra = camada.split()[3].filter(ImageFilter.GaussianBlur(g * 0.012))
    escuro = Image.new("RGBA", (g, g), (30, 10, 60, 110))
    img.paste(escuro, (int(g * 0.008), int(g * 0.012)), sombra)
    img.alpha_composite(camada)
    return img.resize((LADO, LADO), Image.LANCZOS)


def gravar(base, pasta):
    tamanhos = {
        "32x32.png": 32, "64x64.png": 64, "128x128.png": 128, "128x128@2x.png": 256, "icon.png": 512,
        "dock.png": 512, "StoreLogo.png": 50, "Square30x30Logo.png": 30, "Square44x44Logo.png": 44,
        "Square71x71Logo.png": 71, "Square89x89Logo.png": 89, "Square107x107Logo.png": 107,
        "Square142x142Logo.png": 142, "Square150x150Logo.png": 150, "Square284x284Logo.png": 284,
        "Square310x310Logo.png": 310,
    }
    for nome, lado in tamanhos.items():
        if (pasta / nome).exists() or nome in ("icon.png", "32x32.png"):
            base.resize((lado, lado), Image.LANCZOS).save(pasta / nome)
    base.save(pasta / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    base.save(pasta / "icon.icns")


if __name__ == "__main__":
    base = icone()
    base.save(MARCA / "codemega-1024.png")
    for canal in ("dev", "beta", "prod"):
        pasta = ICONES / canal
        if pasta.is_dir():
            gravar(base, pasta)
            print("ícones gravados em", pasta)
