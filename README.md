# SHAQ OS 2027

> “2027 não será sobre começar de novo. Será sobre construir de maneira diferente.”

Sistema operacional pessoal de transformação, inteligência estratégica e execução adaptado ao TDAH, com mentor Gemini (server-side), diagnóstico progressivo, memória persistente no Firebase Firestore (Google Login), dez dimensões da vida, rotina diária e revisões semanais/mensais.

## Recursos Principais

- **Identidade & Arquétipos**: O Estrategista Construtor (Sábio 40%, Governante 35%, Criador 25%, Rebelde na comunicação).
- **Arquitetura TDAH**: 1 prioridade principal + até 3 compromissos por dia, microetapas, modos *Normal*, *Difícil* e *Recuperação*.
- **Mentor Gemini (SSE Streaming)**: Alterna entre *Conselheiro*, *Executor*, *Confronto* e *Reflexão*, com chave protegida no servidor.
- **Diagnóstico Progressivo**: Entrevista guiada (1 pergunta por vez) gerando relatório estruturado em 8 blocos.
- **10 Dimensões da Vida**: Objetivos, ações, indicador real, histórico e revisão por dimensão.
- **Rotina Diária**: Fluxo simples Manhã · Durante o dia · Noite.
- **Revisões Semanal e Mensal**: Histórico real e síntese estratégica assistida por IA.
- **Memória Persistente Auditável**: Fatos, hipóteses, metas e acontecimentos editáveis e excluíveis no Firestore.
- **Portabilidade Multi-IA**: Exportação JSON e Markdown + cópia do Prompt Mestre com memória viva. Veja também [`PROMPT_MASTER.md`](./PROMPT_MASTER.md).
- **Tema Escuro & Claro**: Paleta editorial `#101114`, `#F1EFE9`, `#777A80`, `#C7F000`.

## Como Executar Localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Configure o arquivo `.env` com base em `.env.example`:
   ```env
   GEMINI_API_KEY="sua_chave_gemini"
   APP_URL="http://localhost:3000"
   ```
3. Certifique-se de que `firebase-applet-config.json` aponta para o seu projeto Firebase com Firestore e Google Authentication ativados.
4. Inicie o servidor completo (Express + Vite):
   ```bash
   npm run dev
   ```

## Segurança

- A chave `GEMINI_API_KEY` nunca é exposta no navegador; todas as chamadas ao `@google/genai` ocorrem nas rotas `/api/mentor/*` em `server.ts`.
- As regras de segurança do Firestore (`firestore.rules`) restringem cada coleção estritamente ao `uid` do usuário autenticado e validam tipos, chaves e limites de tamanho.
