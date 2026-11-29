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

// Horário de funcionamento da clínica (08:00 às 19:00)
const OPEN_MINUTES = 8 * 60   // 08:00 = 480
const CLOSE_MINUTES = 19 * 60 // 19:00 = 1140
const SLOT_STEP_MINUTES = 30  // Intervalos de 30 em 30 minutos

function timeToMinutes(timeStr) {
    if (!timeStr || typeof timeStr !== "string" || !/^\d{2}:\d{2}$/.test(timeStr)) {
        return null
    }
    const [hours, minutes] = timeStr.split(":").map(Number)
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
        return null
    }
    return hours * 60 + minutes
}

function minutesToTime(totalMinutes) {
    const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0")
    const minutes = String(totalMinutes % 60).padStart(2, "0")
    return `${hours}:${minutes}`
}

function intervalsOverlap(startA, endA, startB, endB) {
    return startA < endB && startB < endA
}

function isValidDateString(dateStr) {
    return typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
}

// GET /api/appointments/available?date=YYYY-MM-DD&serviceName=...
// Rota pública/autenticada que retorna os horários livres de um dia para o serviço escolhido
router.get("/available", async (req, res) => {
    try {
        const { date, serviceName } = req.query

        if (!isValidDateString(date)) {
            return res.status(400).json({ error: "Informe uma data válida no formato YYYY-MM-DD" })
        }

        const serviceInfo = SERVICES[serviceName]
        if (!serviceInfo) {
            return res.status(400).json({
                error: "Serviço inválido. Escolha entre: Consultas & Exames, Estética, Banho & Tosa ou Cirurgias & Especialidades",
            })
        }

        // Busca agendamentos ativos naquele dia para o mesmo serviço
        const busyAppointments = await Appointment.find({
            date,
            serviceName,
            status: "Agendado",
        })

        const availableSlots = []
        const duration = serviceInfo.durationMinutes

        for (
            let start = OPEN_MINUTES;
            start + duration <= CLOSE_MINUTES;
            start += SLOT_STEP_MINUTES
        ) {
            const end = start + duration

            const hasConflict = busyAppointments.some((appt) => {
                const apptStart = timeToMinutes(appt.time)
                if (apptStart === null) return false
                const apptEnd = apptStart + (appt.durationMinutes || duration)
                return intervalsOverlap(start, end, apptStart, apptEnd)
            })

            if (!hasConflict) {
                availableSlots.push(minutesToTime(start))
            }
        }

        return res.status(200).json({
            date,
            serviceName,
            durationMinutes: duration,
            price: serviceInfo.price,
            availableSlots,
        })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao consultar horários disponíveis" })
    }
})

// A partir daqui todas as rotas exigem login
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

        if (!isValidDateString(date) || !time) {
            return res.status(400).json({ error: "Data (YYYY-MM-DD) e horário (HH:MM) são obrigatórios" })
        }

        const startMinutes = timeToMinutes(time)
        if (startMinutes === null) {
            return res.status(400).json({ error: "Formato de horário inválido. Use HH:MM (ex: 14:00)" })
        }

        const endMinutes = startMinutes + serviceInfo.durationMinutes
        if (startMinutes < OPEN_MINUTES || endMinutes > CLOSE_MINUTES) {
            return res.status(400).json({
                error: "Horário fora do expediente da clínica (08:00 às 19:00, considerando a duração do serviço)",
            })
        }

        // Confirma que o pet pertence ao usuário logado
        const pet = await Pet.findOne({ _id: petId, owner: req.userId })
        if (!pet) {
            return res.status(404).json({ error: "Pet não encontrado para este usuário" })
        }

        // Busca agendamentos ativos no mesmo dia (do mesmo serviço ou do mesmo pet)
        const activeDayAppointments = await Appointment.find({
            date,
            status: "Agendado",
            $or: [{ serviceName }, { pet: petId }],
        })

        for (const appt of activeDayAppointments) {
            const apptStart = timeToMinutes(appt.time)
            if (apptStart === null) continue
            const apptEnd = apptStart + appt.durationMinutes

            if (intervalsOverlap(startMinutes, endMinutes, apptStart, apptEnd)) {
                if (appt.pet.toString() === petId.toString()) {
                    return res.status(400).json({
                        error: "Este pet já possui outro atendimento agendado neste intervalo de horário",
                    })
                }
                return res.status(400).json({
                    error: "Este horário conflita com outro atendimento já agendado para o serviço escolhido",
                })
            }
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
