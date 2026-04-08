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

export function buildQueryOptions<T extends Record<string, any>>(
    queryParams: QueryOptions,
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

    // ✨ Clean filters
    const cleanedFilters: Record<string, any> = {};
    Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '' && value !== 'undefined') {
            cleanedFilters[key] = value;
        }
    });

    // 🔍 Search logic
    if (search && searchFields) {
        const fields = searchFields
            .split(',')
            .map(f => f.trim())
            .filter(f => allowedFields.includes(f as keyof T));

        if (fields.length) {
            query.$or = fields.map(field => ({
                [field]: new RegExp(search, 'i'),
            })) as FilterQuery<T>[];
        }
    }

    // 🎯 Type-smart filtering
    Object.entries(cleanedFilters).forEach(([key, value]) => {
        if (allowedFields.includes(key as keyof T)) {
            const parsedValue = isNaN(value) ? value : Number(value);
            
            if (typeof parsedValue === 'string') {
                // Exact match for ObjectIds or boolean strings, otherwise regex
                if (mongoose.Types.ObjectId.isValid(parsedValue) && parsedValue.length === 24) {
                    (query as any)[key] = parsedValue;
                } else if (parsedValue === 'true' || parsedValue === 'false') {
                    (query as any)[key] = parsedValue === 'true';
                } else {
                    (query as any)[key] = new RegExp(parsedValue, 'i');
                }
            } else {
                (query as any)[key] = parsedValue;
            }
        }
    });

    // 🔃 Sorting
    if (sortBy && allowedFields.includes(sortBy as keyof T)) {
        sort[sortBy] = order === 'desc' ? -1 : 1;
    } else {
        sort.createdAt = -1; // default sort
    }

    return {
        query: sanitizeFilter(query),
        sort,
    };
}
