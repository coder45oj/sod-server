import mongoose, { FilterQuery, sanitizeFilter } from 'mongoose';

interface QueryOptions {
    search?: string;
    searchFields?: string;
    sortBy?: string;
    order?: string;
    page?: string;
    limit?: string;
    [key: string]: any;
}

/**
 * Build a MongoDB query and sort object based on request query params.
 * @param queryParams Query string params from request
 * @param createdBy User ID or reference to restrict results
 * @param allowedFields List of model fields allowed for filtering and search
 */
export function buildQueryOptions<T>(
    queryParams: QueryOptions,
    // createdBy: mongoose.Schema.Types.ObjectId | undefined,
    allowedFields: (keyof T)[]
): {
    query: FilterQuery<T>;
    sort: Record<string, 1 | -1>;
} {
    const {
        search,
        searchFields = '',
        sortBy,
        order,
        page,
        limit,
        ...filters
    } = queryParams;

    const query: FilterQuery<T> = {};
    const sort: Record<string, 1 | -1> = {};

    const cleanedFilters: Record<string, any> = {};
    Object.entries(filters).forEach(([key, value]) => {
        if (
            value !== undefined &&
            value !== null &&
            value !== '' &&
            value !== 'undefined'
        ) {
            cleanedFilters[key] = value;
        }
    });

    // ✅ Validate & Apply Search Fields
    if (search && searchFields) {
        const fields = searchFields
            .split(',')
            .map(f => f.trim())
            .filter((f) => allowedFields.includes(f as keyof T));

        if (fields.length) {
            query.$or = fields.map(field => ({
                [field]: new RegExp(search, 'i'),
            } as FilterQuery<T>));
        }
    }

    // ✅ Apply validated filters
    Object.keys(cleanedFilters).forEach(key => {
        if (allowedFields.includes(key as keyof T)) {
            (query as Record<string, any>)[key] = new RegExp(cleanedFilters[key], 'i');
        }
    });

    // ✅ Validate and apply sorting
    if (sortBy && allowedFields.includes(sortBy as keyof T)) {
        sort[sortBy] = order === 'desc' ? -1 : 1;
    }

    return { query, sort };
}
