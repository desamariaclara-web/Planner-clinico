# Planner Clínico 2027 (Supabase)

PWA com login (Supabase Auth) e dados no Postgres do Supabase, protegidos por RLS: cada usuário só enxerga os próprios itens. Não use dados identificáveis de pacientes (nome, CPF, telefone); use iniciais ou códigos.

## Configurar o Supabase
1. Crie um projeto em supabase.com.
2. **SQL Editor**: cole e execute `supabase.sql` (cria a tabela `planner_items` e as políticas RLS).
3. **Authentication > Users > Add user**: crie seu usuário (e-mail e senha). Em Authentication > Providers > Email, desative "Allow new users to sign up" se for só para você.
4. **Project Settings > API**: copie a *Project URL* e a chave **anon public** e cole em `config.js`. Nunca use a `service_role`. A chave anon é pública por desenho; a proteção vem do login e do RLS.
5. Em Authentication > URL Configuration, coloque a URL do seu GitHub Pages em *Site URL*.

## Publicar no GitHub Pages
1. Envie todos os arquivos para a raiz de um repositório.
2. Settings > Pages > Deploy from a branch > `main` / `(root)`.
3. Acesse `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.
4. Ao alterar arquivos, aumente `CACHE` no `sw.js` (ex.: `pc27-v3`).

## Notas
- O `localStorage` guarda apenas preferências de filtro. Dados de versões antigas são migrados para a nuvem (com sua confirmação) no primeiro login.
- O service worker não faz cache da API do Supabase nem de requisições autenticadas.
- O campo de horário foi removido, pois a tabela não tem essa coluna.
