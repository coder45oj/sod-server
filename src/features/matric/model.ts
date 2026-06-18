import mongoose from "mongoose";

const matricCounterSchema = new mongoose.Schema({
    _id: { type: String },
    year: { type: Number, required: true },
    centerId: { type: String, required: true },
    lastSerial: { type: Number, required: true, default: 0 }
});

const MatricCounter = mongoose.model("Matriccounter", matricCounterSchema)

export default MatricCounter