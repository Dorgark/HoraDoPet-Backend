import express from "express"
import mongoose from "mongoose"
import validator from "validator"
import ContactMessage from "../schemas/ContactMessage.js"
import User from "../schemas/User.js"
import authMiddleware from "../middlewares/authMiddleware.js"

const router = express.Router()

// POST /api/contact - Enviar mensagem pelo formulário "Fale Conosco" (público)
router.post("/", async (req, res) => {
    try {
        const { name, email, message } = req.body

        if (!name || typeof name !== "string" || validator.isEmpty(name.trim())) {
            return res.status(400).json({ error: "O seu nome é obrigatório" })
        }

        if (!email || typeof email !== "string" || !validator.isEmail(email.trim())) {
            return res.status(400).json({ error: "Informe um e-mail válido" })
        }

        if (!message || typeof message !== "string" || validator.isEmpty(message.trim())) {
            return res.status(400).json({ error: "A mensagem não pode ser vazia" })
        }

        const newMessage = await ContactMessage.create({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            message: message.trim(),
        })

        return res.status(201).json({
            resposta: "Mensagem enviada com sucesso! Nossa equipe entrará em contato em breve.",
            contactMessage: newMessage,
        })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao enviar a mensagem" })
    }
})

// GET /api/contact - Listar todas as mensagens recebidas (Apenas Admin do Petshop)
router.get("/", authMiddleware, async (req, res) => {
    try {
        const currentUser = await User.findById(req.userId)
        if (!currentUser || currentUser.role !== "admin") {
            return res.status(403).json({ error: "Acesso restrito ao administrador do petshop" })
        }

        const messages = await ContactMessage.find().sort({ createdAt: -1 })
        return res.status(200).json(messages)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao buscar mensagens de contato" })
    }
})

// PATCH /api/contact/:id/read - Marcar mensagem como lida (Apenas Admin)
router.patch("/:id/read", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "ID da mensagem inválido" })
        }

        const currentUser = await User.findById(req.userId)
        if (!currentUser || currentUser.role !== "admin") {
            return res.status(403).json({ error: "Acesso restrito ao administrador do petshop" })
        }

        const updated = await ContactMessage.findByIdAndUpdate(
            id,
            { read: true },
            { returnDocument: "after" }
        )
        if (!updated) {
            return res.status(404).json({ error: "Mensagem não encontrada" })
        }

        return res.status(200).json(updated)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao atualizar mensagem" })
    }
})

// DELETE /api/contact/:id - Excluir uma mensagem (Apenas Admin)
router.delete("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "ID da mensagem inválido" })
        }

        const currentUser = await User.findById(req.userId)
        if (!currentUser || currentUser.role !== "admin") {
            return res.status(403).json({ error: "Acesso restrito ao administrador do petshop" })
        }

        const deleted = await ContactMessage.findByIdAndDelete(id)
        if (!deleted) {
            return res.status(404).json({ error: "Mensagem não encontrada" })
        }

        return res.status(200).json({ resposta: "Mensagem removida com sucesso" })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao remover mensagem" })
    }
})

export default router
