// Codemega: o painel "Produção ao vivo", fixo no lado direito de cada sessão.
import { Extension } from "../sdk"
import en from "./i18n/en"

export default Extension.define({
  id: "producao",
  i18n: {
    en,
    br: () => import("./i18n/br"),
  },
})
