import { Document } from "mongoose";

const paginatedResponse = (dataset: Omit<Document<unknown, {}, {
    [x: string]: any;
}> & {
    [x: string]: any;
} & Required<{
    _id: unknown;
}>, never>[], page: number, pageSize: number) => {
    const totalItems = dataset.length
    const totalPages = Math.ceil(totalItems / pageSize)

    if (page < 1 || page > totalPages) {
        return
    }
    const start = (page - 1) * pageSize
    const end = start + pageSize
    const docs = dataset.slice(start, end)

    return {
        docs,
        totalItems,
        totalPages,
        page,
        pageSize,
        next: page < totalPages ? page + 1 : null,
        prev: page > 1 ? page - 1 : null
    }
}

export default paginatedResponse