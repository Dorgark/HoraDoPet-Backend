import express from "express"
import mongoose from "mongoose"
import Appointment from "../schemas/Appointment.js"
import Pet from "../schemas/Pet.js"
import User from "../schemas/User.js"
import authMiddleware from "../middlewares/authMiddleware.js"

const router = express.Router()

// Tabela fixa e simples com as informações dos 3 serviços
const SERVICES = {
    "Consultas & Exames": {
        durationMinutes: 45,
        price: 120.0,
    },
    "Estética, Banho & Tosa": {
        durationMinutes: 60,
        price: 75.0,
    },
    "Cirurgias & Especialidades": {
        durationMinutes: 90,
        price: 250.0,
    },
}

router.use(authMiddleware)

// POST /api/appointments - Criar um novo agendamento
router.post("/", async (req, res) => {
    try {
        const { petId, serviceName, date, time, notes } = req.body

        if (!petId || !mongoose.Types.ObjectId.isValid(petId)) {
            return res.status(400).json({ error: "Selecione um pet válido" })
        }

        const serviceInfo = SERVICES[serviceName]
        if (!serviceInfo) {
            return res.status(400).json({
                error: "Serviço inválido. Escolha entre: Consultas & Exames, Estética, Banho & Tosa ou Cirurgias & Especialidades",
            })
        }

        if (!date || !time) {
            return res.status(400).json({ error: "Data e horário são obrigatórios" })
        }

        // Confirma que o pet pertence ao usuário logado
        const pet = await Pet.findOne({ _id: petId, owner: req.userId })
        if (!pet) {
            return res.status(404).json({ error: "Pet não encontrado para este usuário" })
        }

        // Verifica se já existe agendamento ativo no mesmo dia e horário para o mesmo serviço
        const existingSlot = await Appointment.findOne({
            serviceName,
            date,
            time,
            status: "Agendado",
        })
        if (existingSlot) {
            return res.status(400).json({ error: "Este horário já está ocupado para o serviço escolhido" })
        }

        const appointment = await Appointment.create({
            user: req.userId,
            pet: petId,
            serviceName,
            durationMinutes: serviceInfo.durationMinutes,
            price: serviceInfo.price,
            date,
            time,
            notes: notes ? notes.trim() : "",
        })

        return res.status(201).json({
            resposta: "Agendamento realizado com sucesso",
            appointment,
        })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao criar agendamento" })
    }
})

// GET /api/appointments - Histórico de agendamentos do cliente logado
router.get("/", async (req, res) => {
    try {
        const appointments = await Appointment.find({ user: req.userId })
            .populate("pet", "name species breed size")
            .sort({ date: -1, time: -1 })

        return res.status(200).json(appointments)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao buscar histórico de agendamentos" })
    }
})

// GET /api/appointments/admin - Histórico completo de todos os agendamentos (visão Admin do Petshop)
router.get("/admin", async (req, res) => {
    try {
        const currentUser = await User.findById(req.userId)
        if (!currentUser || currentUser.role !== "admin") {
            return res.status(403).json({ error: "Acesso restrito ao administrador do petshop" })
        }

        const appointments = await Appointment.find()
            .populate("user", "name email number")
            .populate("pet", "name species breed size age weight notes")
            .sort({ date: -1, time: -1 })

        return res.status(200).json(appointments)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao buscar agendamentos do petshop" })
    }
})

// PATCH /api/appointments/:id/status - Cancelar ou atualizar status do agendamento
router.patch("/:id/status", async (req, res) => {
    try {
        const { id } = req.params
        const { status } = req.body

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "ID do agendamento inválido" })
        }

        if (!["Agendado", "Concluído", "Cancelado"].includes(status)) {
            return res.status(400).json({ error: "Status inválido. Use: Agendado, Concluído ou Cancelado" })
        }

        const currentUser = await User.findById(req.userId)
        const isAdmin = currentUser && currentUser.role === "admin"

        // Cliente comum só pode alterar o próprio agendamento (ex: cancelar); Admin pode atualizar qualquer um
        const query = isAdmin ? { _id: id } : { _id: id, user: req.userId }

        const appointment = await Appointment.findOneAndUpdate(
            query,
            { status },
            { returnDocument: "after" }
        )

        if (!appointment) {
            return res.status(404).json({ error: "Agendamento não encontrado" })
        }

        return res.status(200).json({
            resposta: "Status do agendamento atualizado",
            appointment,
        })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao atualizar status do agendamento" })
    }
})

export default router
