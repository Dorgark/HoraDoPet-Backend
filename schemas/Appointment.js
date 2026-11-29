import mongoose from "mongoose"

const AppointmentSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        pet: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Pet",
            required: true,
        },
        serviceName: {
            type: String,
            enum: [
                "Consultas & Exames",
                "Estética, Banho & Tosa",
                "Cirurgias & Especialidades",
            ],
            required: true,
        },
        durationMinutes: {
            type: Number,
            required: true,
        },
        price: {
            type: Number,
            required: true,
        },
        date: {
            type: String,
            required: true,
        },
        time: {
            type: String,
            required: true,
        },
        status: {
            type: String,
            enum: ["Agendado", "Concluído", "Cancelado"],
            default: "Agendado",
        },
        notes: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
)

export default mongoose.model("Appointment", AppointmentSchema)
