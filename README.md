# CRM StartRH · versão de produção (fase 1)

Stack: Vite (frontend) + Firebase (Auth, Firestore, Storage, Functions) + Vercel (hospedagem).

## O que esta fase cobre
- Login com Google restrito a contas @startrh.io (no navegador e no servidor, com `beforeUserSignedIn`).
- Empresas, contatos e leads gravados no Firestore em tempo real. Começa sem dados.
- Regras do Firestore e do Storage (PDF até 10 MB).
- Alerta mensal de CS agendado (todo dia às 8h, horário de Brasília), gerando e-mails pendentes.

## O que ainda NÃO está ativo
- Envio real de e-mails pela Unipile (precisa do endpoint e do ID da conta conectada).
- Cadência de leads (8 etapas), negócios, pós-venda, clientes, documentos e modelos: próximas fases.
- Regra de lead duplicado é checada na tela; uma checagem definitiva no servidor entra na próxima fase.

## 1. Firebase
1. Crie o projeto no console do Firebase e ative: Authentication (Google), Firestore, Storage e Functions.
2. Ative o **Identity Platform** (necessário para `beforeUserSignedIn`).
3. Em Authentication > Settings > Authorized domains, adicione o domínio do Vercel.
4. Em `.firebaserc`, troque `SEU_PROJETO_FIREBASE` pelo ID do projeto.
5. Segredo da Unipile: `firebase functions:secrets:set UNIPILE_API_KEY`

## 2. Variáveis de ambiente (nenhuma com prefixo VITE_)
No Vercel (Settings > Environment Variables) e no `.env` local, cadastre:
`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID` e `ALLOWED_DOMAIN` (valor `startrh.io`).
A configuração chega ao navegador pela rota `/api/config`, que lê essas variáveis no servidor. Isso funciona tanto no Vercel quanto no `npm run dev`.

## 3. Rodar localmente
```
npm install
npm run dev
```

## 4. Deploy
```
firebase deploy --only firestore:rules,storage,functions
```
No Vercel, conecte o repositório. O build é `npm run build` e a saída é `dist`.

## 5. Conta master
Depois do primeiro login da conta Comercial, pegue o UID no console do Firebase (Authentication) e rode:
```
cd functions && npm install && node scripts/set-admin.js <UID>
```
