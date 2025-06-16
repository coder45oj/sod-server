import { NextFunction, Response } from "express";
import response from "../../utilities/response";
import { createToken, verifyToken } from "../token/service";
import { User } from "../user/model";
import { Req } from "../../types";
import mailer from "../../service/mailer";
import Token from "../token/model";

export const inviteCoordinator = async (req: Req, res: Response, next: NextFunction) => {
    const { email, centerId } = req.body;

    if (!email || !centerId) {
        return response(res, 400, "Email and CenterId are required")
    }

    try {
        const existing = await User.findOne({ email });

        if (existing && existing.emailVerified) {
            return response(res, 400, "user already exists and is verified")
        }


        let invitedUser;
        if (existing) {
            existing.type = 'coordinator';
            existing.center = centerId;
            await existing.save();
            invitedUser = existing;
        } else {
            console.log({ existing, email });
            invitedUser = await User.create({
                email,
                center: centerId,
                role: 'coordinator',
                status: "inactive"
            });
        }
        const token = await createToken(invitedUser, "acceptInvite")
        if (!token.status) return response(res, 400, token.message);
        await mailer(email, "You are invited to be a coordinator", { data: `${process.env.BASEURL}/accept-invite?token=${token.data}` }, "coordinator_invite");
        console.log(`Send email to ${email} with token: ${token.data}`);
        response(res, 200, "Invite sent successfully")
    } catch (err) {
        console.log({ err });
    }
};

export const acceptInvite = async (req: Req, res: Response, next: NextFunction) => {
    const { token } = req.params;
    const { firstName, lastName, email, password } = req.body;
    console.log({ token });

    try {
        const foundToken = await verifyToken(token, email, "acceptInvite")
        console.log({ foundToken });

        if (!foundToken.data) return response(res, 400, foundToken.message)
        const user = await User.findOne({ _id: foundToken.data._id })
        if (!user) return response(res, 400, "Invalid or expired token")

        user.firstName = firstName;
        user.lastName = lastName;
        user.password = password;
        user.emailVerified = true;
        user.status = "active"

        await user.save();
        response(res, 200, "Invite accepted. Account setup is complete")
    } catch (err) {
        next(err)
    }
};
