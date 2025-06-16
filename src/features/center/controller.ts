import { Req } from "../../types";
import { buildQueryOptions } from "../../utilities/buildQueryOptions";
import paginatedResponse from "../../utilities/pagination";
import response from "../../utilities/response";
import { UserType } from "../user/model";
import Center, { CenterType } from "./model";
import { NextFunction, Response } from 'express';

export const getAllCenters = async (req: Req, res: Response, next: NextFunction) => {
    const { page, limit, search,
        searchFields = '', sortBy, order, ...filters } = req.query
    try {
        const { query, sort } = buildQueryOptions<CenterType>(
            req.query,
            ["name", "manager", "address"]
        );
        const centers = await Center.find(query).sort(sort).populate('manager', 'name email');
        if (page && limit) {
            const pageSize = Number(limit)
            const paginatedData = paginatedResponse(centers, +page, pageSize)
            response(res, 200, "centers fetched successfully", paginatedData)
        } else {
            response(res, 200, "centers fetched successfully", centers)
        }
    } catch (err: any) {
        next(err)
    }
};

export const getCenterById = async (req: Req, res: Response, next: NextFunction) => {
    try {
        const center = await Center.findById(req.params.id).populate('manager');
        if (!center) return response(res, 404, 'center not found')
        response(res, 200, 'center fetched successfully', center)
    } catch (err) {
        next(err)
    }
};

export const createCenter = async (req: Req, res: Response, next: NextFunction) => {
    const { name, location, manager } = req.body;
    try {
        const newCenter = await Center.create({ name, location, manager });
        response(res, 201, 'center created', newCenter);
    } catch (err) {
        next(err)
    }
};

export const updateCenter = async (req: Req, res: Response, next: NextFunction) => {
    const { name, address } = req.body;
    try {
        const updated = await Center.findByIdAndUpdate(
            req.params.id,
            { name, address },
            { new: true }
        );
        if (!updated) return response(res, 404, 'center not found');
        response(res, 200, 'center updated successfully', updated)
    } catch (err) {
        next(err)
    }
};

export const deleteCenter = async (req: Req, res: Response, next: NextFunction) => {
    try {
        const deleted = await Center.findByIdAndDelete(req.params.id);
        if (!deleted) return response(res, 404, 'center not found')
        response(res, 200, 'center deleted')
    } catch (err) {
        next(err)
    }
};
