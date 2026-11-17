import jwt from "jsonwebtoken"

function authMiddleware (req, res, next) {
    const trashToken = req.headers["authorization"]
    if (!trashToken) {
        return res.status(401).json({ error: "Token não fornecido" })
    }
    
    const token = trashToken.replace("Bearer ", "")
    
    try {
        const verifiedToken = jwt.verify(token, process.env.JWT_SECRET)
        req.userId = verifiedToken.id
        next()
    }
    catch(error) {
        res.status(401).json({ error: "Token inválido ou expirado" })
    }
}

export default authMiddleware
