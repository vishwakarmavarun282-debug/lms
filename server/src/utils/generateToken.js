import jwt from "jsonwebtoken";

export  const generateToken = (res, user, message) => {
    const token = jwt.sign({userId: user._id}, process.env.CLOUDINARY_SECRET, {
        expiresIn:"1d"
    });
    return res
    .status(200)
    .cookie("token", token, {
        httpOnly: true, //  Prevents client-side JavaScript from reading the cookie (protects against XSS attacks).
        sameSite: "strict",  // Prevents the cookie from being sent on cross-site requests (protects against CSRF attacks).
        maxAge: 24 * 60 * 60 * 1000 // 1 day
    }).json({
        success: true,
        message,
        user,
        token
    })
}