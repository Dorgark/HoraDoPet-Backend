# 🐾 Hora do Pet — API Backend

API RESTful da clínica veterinária e pet shop **Hora do Pet**, construída com **Node.js**, **Express** e **MongoDB (Mongoose)**.

O sistema gerencia:
1. **Autenticação e Conta** (Cadastro, Login com JWT, Perfil Cliente/Admin, Edição e Exclusão em cascata).
2. **Meus Pets** (CRUD completo dos pets vinculados ao tutor logado).
3. **Agendamentos e Disponibilidade** (Marcação de horários sem pagamento online, cálculo automático de duração e valor, bloqueio de conflito por intervalo de tempo, histórico do cliente e painel completo do administrador).
4. **Fale Conosco** (Envio público de mensagens da Home e gerenciamento pelo administrador).

---

## 🚀 Como Rodar o Projeto Localmente

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente (`.env`)
Crie um arquivo `.env` na raiz do projeto (use `.env.example` como base):
```env
PORT=3000
MONGODB_URI=mongodb+srv://<usuario>:<senha>@<cluster>.mongodb.net/
JWT_SECRET=seu_segredo_jwt_super_seguro
JWT_EXPIRES_IN=7d
```

### 3. Iniciar o servidor
```bash
# Modo desenvolvimento (com nodemon)
npm run dev

# Modo produção
npm start
```
O servidor iniciará em `http://localhost:3000`.

---

## 📁 Estrutura de Pastas

```text
HoraDoPet-Backend/
├── middlewares/
│   └── authMiddleware.js   # Validação do token JWT (Bearer Token)
├── routes/
│   ├── auth.js             # Registro, Login, Perfil (/me), Edição e Exclusão
│   ├── pets.js             # CRUD de Pets do tutor autenticado
│   ├── appointments.js     # Horários livres, criação e histórico (Cliente/Admin)
│   └── contact.js          # Formulário "Fale Conosco" (Público e Admin)
├── schemas/
│   ├── User.js             # Usuário (role: "user" | "admin")
│   ├── Pet.js              # Pet vinculado ao User (owner)
│   ├── Appointment.js      # Agendamento vinculado ao User e Pet
│   └── ContactMessage.js   # Mensagem de contato da Home
├── server.js               # Configuração do Express e conexão com o MongoDB
└── package.json
```

---

## 💻 Guia de Integração para o Desenvolvedor Front-End

### Padrão de Autenticação (Rotas Protegidas)
Após o login, salve o `token` retornado (ex: no `localStorage`) e envie-o no cabeçalho `Authorization` em todas as rotas protegidas:

```http
Authorization: Bearer <SEU_TOKEN_JWT>
Content-Type: application/json
```

---

### 1. Autenticação e Usuário (`/api/auth`)

#### `POST /api/auth/register` — Criar Conta
- **Acesso:** Público
- **Body:**
  ```json
  {
    "name": "Maria Oliveira",
    "email": "maria@email.com",
    "password": "senhaSegura123",
    "number": "81999990000"
  }
  ```
- **Sucesso (`201 Created`):**
  ```json
  { "resposta": "Usuario registrado com sucesso" }
  ```

#### `POST /api/auth/login` — Entrar
- **Acesso:** Público
- **Body:**
  ```json
  {
    "email": "maria@email.com",
    "password": "senhaSegura123"
  }
  ```
- **Sucesso (`200 OK`):**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "_id": "6749...",
      "name": "Maria Oliveira",
      "email": "maria@email.com",
      "number": "81999990000",
      "role": "user"
    }
  }
  ```
  > **Dica para o Front-End:** Use `user.role` (`"user"` ou `"admin"`) para decidir se redireciona para a **Área do Tutor** ou para o **Painel Administrativo do Petshop**.

#### `GET /api/auth/me` — Dados do Usuário Logado
- **Acesso:** Protegido (`Bearer Token`)
- **Sucesso (`200 OK`):** Retorna o objeto do usuário logado (`_id`, `name`, `email`, `number`, `role`). Ideal para manter a sessão ativa ao recarregar a página.

#### `PATCH /api/auth/edit` — Atualizar Perfil
- **Acesso:** Protegido (`Bearer Token`)
- **Body (todos os campos são opcionais):**
  ```json
  {
    "name": "Maria Silva",
    "email": "maria.silva@email.com",
    "number": "81988887777",
    "password": "novaSenha123"
  }
  ```

#### `DELETE /api/auth/delete` — Excluir Conta
- **Acesso:** Protegido (`Bearer Token`)
- Remove a conta do usuário e todos os seus pets e agendamentos vinculados.

---

### 2. Gerenciamento de Pets (`/api/pets`)

Todas as rotas de `/api/pets` exigem `Authorization: Bearer <token>`.

#### `POST /api/pets` — Cadastrar Pet
- **Body:**
  ```json
  {
    "name": "Thor",
    "species": "Cachorro",
    "breed": "Golden Retriever",
    "size": "Grande",
    "age": 3,
    "weight": 32.5,
    "notes": "Alérgico a shampoo comum."
  }
  ```
  - Campos obrigatórios: `name`, `species`.
  - Valores aceitos em `size`: `"Pequeno"`, `"Médio"`, `"Grande"` (padrão: `"Médio"`).
  - `breed` padrão: `"SRD"`.
- **Sucesso (`201 Created`):**
  ```json
  {
    "resposta": "Pet cadastrado com sucesso",
    "pet": { "_id": "6749...", "name": "Thor", "species": "Cachorro", "...": "..." }
  }
  ```

#### `GET /api/pets` — Listar Pets do Usuário Logado
- **Sucesso (`200 OK`):** Retorna um array `[ ... ]` com todos os pets do cliente para exibir na "Área do Tutor" e popular o `<select>` de pets na tela de agendamento.

#### `GET /api/pets/:id` — Detalhes de um Pet
#### `PATCH /api/pets/:id` — Editar um Pet
#### `DELETE /api/pets/:id` — Remover um Pet

---

### 3. Agendamentos e Horários (`/api/appointments`)

#### Tabela Oficial de Serviços Aceitos (`serviceName`)
O campo `serviceName` deve ser enviado **exatamente** com um dos 3 nomes abaixo. O backend preenche `durationMinutes` e `price` automaticamente:

| `serviceName` | Duração (`durationMinutes`) | Valor (`price`) |
| :--- | :---: | :---: |
| `"Consultas & Exames"` | `45` min | `R$ 120,00` (`120`) |
| `"Estética, Banho & Tosa"` | `60` min | `R$ 75,00` (`75`) |
| `"Cirurgias & Especialidades"` | `90` min | `R$ 250,00` (`250`) |

> **Fluxo de Auto-Fill recomendado no Front-End:**
> Na Home, quando o usuário clicar em **"Agendar Horário"** em um dos 3 cards, navegue para a página do formulário passando o serviço na URL, por exemplo:
> `/agendar?service=Estética,%20Banho%20%26%20Tosa`
> Na página de agendamento, leia `searchParams.get("service")` e já deixe o serviço selecionado e os dados (duração e valor informativo para pagamento presencial) preenchidos na tela.

#### `GET /api/appointments/available` — Buscar Horários Disponíveis no Dia
- **Acesso:** Público
- **Query Params:**
  - `date`: Data no formato `YYYY-MM-DD` (ex: `2026-12-15`)
  - `serviceName`: Nome exato de um dos 3 serviços (com `encodeURIComponent`)
- **Exemplo de chamada:**
  ```javascript
  const url = `http://localhost:3000/api/appointments/available?date=2026-12-15&serviceName=${encodeURIComponent("Estética, Banho & Tosa")}`;
  ```
- **Sucesso (`200 OK`):**
  ```json
  {
    "date": "2026-12-15",
    "serviceName": "Estética, Banho & Tosa",
    "durationMinutes": 60,
    "price": 75,
    "availableSlots": ["08:00", "08:30", "09:00", "09:30", "..."]
  }
  ```
  - Funciona dentro do expediente da clínica (**08:00 às 19:00**).
  - Já remove automaticamente qualquer horário que colida com a duração de outro atendimento marcado naquele dia.

#### `POST /api/appointments` — Confirmar Agendamento
- **Acesso:** Protegido (`Bearer Token`)
- **Body:**
  ```json
  {
    "petId": "674900000000000000000001",
    "serviceName": "Estética, Banho & Tosa",
    "date": "2026-12-15",
    "time": "14:00",
    "notes": "Tosa higiênica e banho morno"
  }
  ```
- **Sucesso (`201 Created`):**
  ```json
  {
    "resposta": "Agendamento realizado com sucesso",
    "appointment": {
      "_id": "6749...",
      "user": "6749...",
      "pet": "674900000000000000000001",
      "serviceName": "Estética, Banho & Tosa",
      "durationMinutes": 60,
      "price": 75,
      "date": "2026-12-15",
      "time": "14:00",
      "status": "Agendado",
      "notes": "Tosa higiênica e banho morno"
    }
  }
  ```

#### `GET /api/appointments` — Histórico do Cliente Logado
- **Acesso:** Protegido (`Bearer Token`)
- **Sucesso (`200 OK`):** Lista todos os agendamentos do cliente logado, já com o objeto `pet` populado (`name`, `species`, `breed`, `size`).

#### `GET /api/appointments/admin` — Histórico Geral da Clínica (Painel Admin)
- **Acesso:** Protegido (`Bearer Token` de usuário com `role: "admin"`)
- **Sucesso (`200 OK`):** Lista todos os agendamentos do petshop com os dados completos do **cliente** (`user`: `name`, `email`, `number`) e do **pet** (`name`, `species`, `breed`, `size`, `age`, `weight`, `notes`).

#### `PATCH /api/appointments/:id/status` — Alterar Status / Cancelar
- **Acesso:** Protegido (`Bearer Token`)
- **Body:**
  ```json
  {
    "status": "Cancelado"
  }
  ```
  - Status aceitos: `"Agendado"`, `"Concluído"`, `"Cancelado"`.
  - O cliente pode cancelar o próprio agendamento; o Admin pode alterar o status de qualquer agendamento.

---

### 4. Fale Conosco (`/api/contact`)

#### `POST /api/contact` — Enviar Mensagem da Home
- **Acesso:** Público
- **Body:**
  ```json
  {
    "name": "Ana Paula",
    "email": "ana@email.com",
    "message": "Gostaria de tirar uma dúvida sobre exames de imagem."
  }
  ```
- **Sucesso (`201 Created`):**
  ```json
  {
    "resposta": "Mensagem enviada com sucesso! Nossa equipe entrará em contato em breve.",
    "contactMessage": { "_id": "6749...", "name": "Ana Paula", "read": false }
  }
  ```

#### `GET /api/contact` — Listar Mensagens (Apenas Admin)
#### `PATCH /api/contact/:id/read` — Marcar como Lida (Apenas Admin)
#### `DELETE /api/contact/:id` — Excluir Mensagem (Apenas Admin)
