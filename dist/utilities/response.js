"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = (res, status, message, data = null) => {
    return res.status(status).json({ message, data: data || null });
};
