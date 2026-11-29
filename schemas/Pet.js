import mongoose from "mongoose"

const PetSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        species: {
            type: String,
            required: true,
            trim: true,
        },
        breed: {
            type: String,
            default: "SRD",
            trim: true,
        },
        size: {
            type: String,
            enum: ["Pequeno", "Médio", "Grande"],
            default: "Médio",
        },
        age: {
            type: Number,
            min: 0,
        },
        weight: {
            type: Number,
            min: 0,
        },
        notes: {
            type: String,
            default: "",
            trim: true,
        },
    },
    {
        timestamps: true,
    }
)

export default mongoose.model("Pet", PetSchema)
