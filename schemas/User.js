import mongoose from "mongoose"

const UserSchema = new mongoose.Schema({
    name: String,
    email: String,
    password: String,
    number: String,
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user",
    },
})

export default mongoose.model("User", UserSchema)
