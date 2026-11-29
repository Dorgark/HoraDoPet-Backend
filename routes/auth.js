import express from "express"
import bcrypt from "bcryptjs"
import validator from "validator"
import jwt from "jsonwebtoken"
import User from "../schemas/User.js"
import Pet from "../schemas/Pet.js"
import Appointment from "../schemas/Appointment.js"
import authMiddleware from "../middlewares/authMiddleware.js"

const router = express.Router()

router.post("/register", async (req, res) => {
    try {
        const { name, email, password, number } = req.body

        if (!email || typeof email !== "string" || !validator.isEmail(email.trim())) {
            return res.status(400).json({ error: "Formato de email inválido" })
        }

        const normalizedEmail = email.trim().toLowerCase()
        const thereIsUser = await User.findOne({ email: normalizedEmail })
        if (thereIsUser) {
            return res.status(400).json({ error: "O Email já está em uso" })
        }

        if (!number || typeof number !== "string" || !validator.isMobilePhone(number.trim(), "pt-BR")) {
            return res.status(400).json({ error: "numero de telefone não é valido" })
        }

        if (!name || typeof name !== "string" || validator.isEmpty(name.trim())) {
            return res.status(400).json({ error: "Nome não pode ser vazio" })
        }

        if (!password || typeof password !== "string" || !validator.isLength(password, { min: 6 })) {
            return res.status(400).json({ error: "Senha tem que ter 6 ou mais caracteres" })
        }

        const hashPassword = await bcrypt.hash(password, 10)

        await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashPassword,
            number: number.trim(),
        })

        res.status(201).json({ resposta: "Usuario registrado com sucesso" })
    } catch (error) {
        res.status(500).json({ error: "Erro interno ao registrar usuário" })
    }
})

router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body

        if (
            !email ||
            typeof email !== "string" ||
            !password ||
            typeof password !== "string" ||
            !validator.isEmail(email.trim()) ||
            validator.isEmpty(password)
        ) {
            return res.status(400).json({ error: "email ou senha inválidos" })
        }

        const dataDb = await User.findOne({ email: email.trim().toLowerCase() })
        if (!dataDb) {
            return res.status(401).json({ error: "email ou senha inválidos" })
        }

        const isPasswordValid = await bcrypt.compare(password, dataDb.password)
        if (!isPasswordValid) {
            return res.status(401).json({ error: "email ou senha inválidos" })
        }

        const token = jwt.sign(
            { id: dataDb._id },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || process.env.JWT_REFRESH || "7d" }
        )

        res.status(200).json({
            token,
            user: {
                _id: dataDb._id,
                name: dataDb.name,
                email: dataDb.email,
                number: dataDb.number,
                role: dataDb.role || "user",
            },
        })
    } catch (error) {
        res.status(500).json({ error: "erro no servidor" })
    }
})

router.patch("/edit", authMiddleware, async (req, res) => {
    try {
        const { name, email, password, number } = req.body
        const dataToUpdate = {}

        if (name !== undefined) {
            if (typeof name !== "string" || validator.isEmpty(name.trim())) {
                return res.status(400).json({ error: "Nome não pode ser vazio" })
            }
            dataToUpdate.name = name.trim()
        }

        if (email !== undefined) {
            if (typeof email !== "string" || !validator.isEmail(email.trim())) {
                return res.status(400).json({ error: "Formato de email inválido" })
            }
            const normalizedEmail = email.trim().toLowerCase()
            const thereIsUser = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: req.userId },
            })
            if (thereIsUser) {
                return res.status(400).json({ error: "O Email já está em uso" })
            }
            dataToUpdate.email = normalizedEmail
        }

        if (number !== undefined) {
            if (typeof number !== "string" || !validator.isMobilePhone(number.trim(), "pt-BR")) {
                return res.status(400).json({ error: "numero de telefone não é valido" })
            }
            dataToUpdate.number = number.trim()
        }

        if (password !== undefined) {
            if (typeof password !== "string" || !validator.isLength(password, { min: 6 })) {
                return res.status(400).json({ error: "Senha tem que ter 6 ou mais caracteres" })
            }
            dataToUpdate.password = await bcrypt.hash(password, 10)
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.userId,
            dataToUpdate,
            { returnDocument: "after" }
        ).select("-password")

        return res.status(200).json(updatedUser)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao atualizar usuário" })
    }
})

router.delete("/delete", authMiddleware, async (req, res) => {
    try {
        await Pet.deleteMany({ owner: req.userId })
        await Appointment.deleteMany({ user: req.userId })
        const deleted = await User.findByIdAndDelete(req.userId).select("-password")
        return res.status(200).json(deleted)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao deletar conta" })
    }
})

router.get("/me", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password")
        if (!user) {
            return res.status(404).json({ error: "Usuário não encontrado" })
        }
        return res.status(200).json(user)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao buscar dados do usuário" })
    }
})

export default router
