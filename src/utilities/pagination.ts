import { Document, Model } from "mongoose";

interface PaginateOptions {
    page?: number;
    limit?: number;
    sort?: any;
    populate?: string | string[];
    lean?: boolean;
}

export async function paginateQuery<T extends Document>(
    model: Model<T>,
    query: object = {},
    options: PaginateOptions = {}
) {
    const {
        page,
        limit,
        sort = {},
        populate,
        lean = true,
    } = options;

    let dbQuery = model.find(query).sort(sort);

    if (populate) dbQuery = dbQuery.populate(populate) as typeof dbQuery;
    if (lean) dbQuery = dbQuery.lean();

    // 🌀 Hybrid Logic
    if (page && limit) {
        const skip = (page - 1) * limit;
        dbQuery = dbQuery.skip(skip).limit(limit);

        const [docs, totalItems] = await Promise.all([
            dbQuery.exec(),
            model.countDocuments(query),
        ]);

        const totalPages = Math.ceil(totalItems / limit);

        return {
            docs,
            totalItems,
            totalPages,
            page,
            pageSize: limit,
            next: page < totalPages ? page + 1 : null,
            prev: page > 1 ? page - 1 : null,
        };
    }

    // 🔓 No Pagination Mode
    const docs = await dbQuery.exec();
    return {
        docs,
        totalItems: docs.length,
        totalPages: 1,
        page: 1,
        pageSize: docs.length,
        next: null,
        prev: null,
    };
}
