import express from "express"
import mongoose from "mongoose"
import validator from "validator"
import Pet from "../schemas/Pet.js"
import authMiddleware from "../middlewares/authMiddleware.js"

const router = express.Router()

const VALID_SIZES = ["Pequeno", "Médio", "Grande"]

// Todas as rotas de pets exigem autenticação
router.use(authMiddleware)

// POST /api/pets - Cadastrar um novo pet
router.post("/", async (req, res) => {
    try {
        const { name, species, breed, size, age, weight, notes } = req.body

        if (!name || typeof name !== "string" || validator.isEmpty(name.trim())) {
            return res.status(400).json({ error: "O nome do pet é obrigatório" })
        }

        if (!species || typeof species !== "string" || validator.isEmpty(species.trim())) {
            return res.status(400).json({ error: "A espécie do pet é obrigatória (ex: Cachorro, Gato)" })
        }

        if (size && !VALID_SIZES.includes(size)) {
            return res.status(400).json({ error: "Porte inválido. Use: Pequeno, Médio ou Grande" })
        }

        if (age !== undefined && (typeof age !== "number" || age < 0)) {
            return res.status(400).json({ error: "A idade deve ser um número válido" })
        }

        if (weight !== undefined && (typeof weight !== "number" || weight <= 0)) {
            return res.status(400).json({ error: "O peso deve ser um número maior que zero" })
        }

        const newPet = await Pet.create({
            owner: req.userId,
            name: name.trim(),
            species: species.trim(),
            breed: breed ? breed.trim() : "SRD",
            size: size || "Médio",
            age,
            weight,
            notes: notes ? notes.trim() : "",
        })

        return res.status(201).json({
            resposta: "Pet cadastrado com sucesso",
            pet: newPet,
        })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao cadastrar o pet" })
    }
})

// GET /api/pets - Listar todos os pets do usuário logado
router.get("/", async (req, res) => {
    try {
        const pets = await Pet.find({ owner: req.userId }).sort({ createdAt: -1 })
        return res.status(200).json(pets)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao buscar os pets" })
    }
})

// GET /api/pets/:id - Buscar detalhes de um pet específico do usuário
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "ID do pet inválido" })
        }

        const pet = await Pet.findOne({ _id: id, owner: req.userId })
        if (!pet) {
            return res.status(404).json({ error: "Pet não encontrado" })
        }

        return res.status(200).json(pet)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao buscar o pet" })
    }
})

// PATCH /api/pets/:id - Editar informações de um pet do usuário
router.patch("/:id", async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "ID do pet inválido" })
        }

        const { name, species, breed, size, age, weight, notes } = req.body
        const dataToUpdate = {}

        if (name !== undefined) {
            if (typeof name !== "string" || validator.isEmpty(name.trim())) {
                return res.status(400).json({ error: "O nome do pet não pode ser vazio" })
            }
            dataToUpdate.name = name.trim()
        }

        if (species !== undefined) {
            if (typeof species !== "string" || validator.isEmpty(species.trim())) {
                return res.status(400).json({ error: "A espécie do pet não pode ser vazia" })
            }
            dataToUpdate.species = species.trim()
        }

        if (breed !== undefined) {
            dataToUpdate.breed = typeof breed === "string" && !validator.isEmpty(breed.trim()) ? breed.trim() : "SRD"
        }

        if (size !== undefined) {
            if (!VALID_SIZES.includes(size)) {
                return res.status(400).json({ error: "Porte inválido. Use: Pequeno, Médio ou Grande" })
            }
            dataToUpdate.size = size
        }

        if (age !== undefined) {
            if (typeof age !== "number" || age < 0) {
                return res.status(400).json({ error: "A idade deve ser um número válido" })
            }
            dataToUpdate.age = age
        }

        if (weight !== undefined) {
            if (typeof weight !== "number" || weight <= 0) {
                return res.status(400).json({ error: "O peso deve ser um número maior que zero" })
            }
            dataToUpdate.weight = weight
        }

        if (notes !== undefined) {
            dataToUpdate.notes = typeof notes === "string" ? notes.trim() : ""
        }

        const updatedPet = await Pet.findOneAndUpdate(
            { _id: id, owner: req.userId },
            dataToUpdate,
            { returnDocument: "after" }
        )

        if (!updatedPet) {
            return res.status(404).json({ error: "Pet não encontrado" })
        }

        return res.status(200).json(updatedPet)
    } catch (error) {
        return res.status(500).json({ error: "Erro ao atualizar o pet" })
    }
})

// DELETE /api/pets/:id - Remover um pet do usuário
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "ID do pet inválido" })
        }

        const deletedPet = await Pet.findOneAndDelete({ _id: id, owner: req.userId })
        if (!deletedPet) {
            return res.status(404).json({ error: "Pet não encontrado" })
        }

        return res.status(200).json({
            resposta: "Pet removido com sucesso",
            pet: deletedPet,
        })
    } catch (error) {
        return res.status(500).json({ error: "Erro ao remover o pet" })
    }
})

export default router
