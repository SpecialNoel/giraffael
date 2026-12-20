import express from "express";
import { authenticateHTTP } from "../../middleware/authenticate-http.js";
import { handleFetchPublicUser } from "./handlers/fetch-public-user-handler.js";

const router = express.Router();

router.get("/:userId", authenticateHTTP, async (req, res) => {
    return await handleFetchPublicUser(req, res);
});

export { router };
