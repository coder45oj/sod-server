import mongoose from "mongoose";

const PaymentSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
    },
    stripeSessionId: {
        type: String,
        required: true,
        unique: true,
    },
    amount: {
        type: Number,
        required: true, // in cents (e.g., 5000 = $50.00)
    },
    currency: {
        type: String,
        default: 'usd',
    },
    status: {
        type: String,
        enum: ['pending', 'paid', 'failed'],
        default: 'pending',
    },
    paidAt: {
        type: Date,
    },
    receiptUrl: {
        type: String,
    },
}, { timestamps: true });

const Payment = mongoose.model("Payment", PaymentSchema)

export default Payment