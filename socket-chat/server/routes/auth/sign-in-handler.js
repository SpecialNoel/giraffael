// sign-in-handler.js

import { findUserByEmail } from "../../services/db-services/user/find-user-by-email-service.js";
import { comparePassword } from "../../utils/password-handler.js";
import { generateAccessToken, generateRefreshToken } from "../../utils/jwt-token-handler.js";
import { ACCESS_TOKEN_EXPIRATION, REFRESH_TOKEN_EXPIRATION } from "../../config/constants.js";
import { successResponse, errorResponse } from "../../utils/api-response.js";

import { validateEmailFormat } from "../../../shared/validation/email-format-validator.js";
import { validatePasswordFormat } from "../../../shared/validation/password-format-validator.js";

async function handleSignIn(req, res) {
    try {
        /* 
         * Receive email and plaintext password from user as sign-in credentials
         * Note that at this stage, server cannot access attributes attached to client's
         *   socket yet since client does not have the accessToken yet (the accessToken will be generated
         *   by server below, which will then be sent to client as part of sign-in success)
         * TLDR: accessToken verification comes after sign-in.
        */
        const { email, plainPassword } = req.body;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_CREDENTIALS_FORMAT",
                    "Invalid email or password format" // explain generically for account login
                )
            );  
        }
        const normalizedEmail = email.trim().toLowerCase();

        // Validate input formats
        if (!validateEmailFormat(normalizedEmail) || !validatePasswordFormat(plainPassword)) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_CREDENTIALS_FORMAT",
                    "Invalid email or password format" // explain generically for account login
                )
            );        
        }

        // Try to find user from database using received email
        const user = await findUserByEmail(normalizedEmail);
        // Handle error where the account associated with the received email does not exist in DB
        if (!user) {
            return res.status(401).json(
                errorResponse(
                    "INVALID_CREDENTIALS",
                    "Invalid email or password" // explain generically for account login
                )
            );
        }
        
        // Compare the received plain password with the record found in DB
        const passwordMatch = await comparePassword(plainPassword, user.passwordHash);
        if (!passwordMatch) {
            // Handle error where the password does not match the one stored in DB
            return res.status(401).json(
                errorResponse(
                    "INVALID_CREDENTIALS",
                    "Invalid email or password" // explain generically for account login
                )
            );
        }

        // Generate JWTs (JSON Web Token) for this user
        // One for authentication purpose only, and another for refresh purpose only
        const accessToken = generateAccessToken(user._id, user.userId);
        const refreshToken = generateRefreshToken(user._id, user.userId);

        // Set the accessToken as an HTTP-Only cookie in the user's browser
        res.cookie("accessToken", accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production", // uses HTTPS if true; uses HTTP otherwise
            sameSite: "lax", // allow cookies in some cross-site situations; block many other cross-site requests 
            maxAge: ACCESS_TOKEN_EXPIRATION,
            path: "/"
        });
        // Set the refreshToken as an HTTP-Only cookie in the user's browser
        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production", // uses HTTPS if true; uses HTTP otherwise
            sameSite: "lax", // allow cookies in some cross-site situations; block many other cross-site requests 
            maxAge: REFRESH_TOKEN_EXPIRATION,
            path: "/"
        });

        // Signin success
        return res.status(200).json(
            successResponse(
                {},
                "Sign in success"
            )
        );
    } catch (err) {
        console.error(err);
        return res.status(500).json(
            errorResponse(
                "OTHER",
                "Internal server error"
            )
        );
    }
}

export { handleSignIn };