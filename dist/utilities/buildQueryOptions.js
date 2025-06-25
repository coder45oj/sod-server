"use strict";
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildQueryOptions = buildQueryOptions;
const mongoose_1 = require("mongoose");
function buildQueryOptions(queryParams, allowedFields) {
    const { search, searchFields = '', sortBy, order, page, limit } = queryParams, filters = __rest(queryParams, ["search", "searchFields", "sortBy", "order", "page", "limit"]);
    const query = {};
    const sort = {};
    // ✨ Clean filters
    const cleanedFilters = {};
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
            .filter(f => allowedFields.includes(f));
        if (fields.length) {
            query.$or = fields.map(field => ({
                [field]: new RegExp(search, 'i'),
            }));
        }
    }
    // 🎯 Type-smart filtering
    Object.entries(cleanedFilters).forEach(([key, value]) => {
        if (allowedFields.includes(key)) {
            const parsedValue = isNaN(value) ? value : Number(value);
            query[key] = typeof parsedValue === 'string'
                ? new RegExp(parsedValue, 'i')
                : parsedValue;
        }
    });
    // 🔃 Sorting
    if (sortBy && allowedFields.includes(sortBy)) {
        sort[sortBy] = order === 'desc' ? -1 : 1;
    }
    else {
        sort.createdAt = -1; // default sort
    }
    return {
        query: (0, mongoose_1.sanitizeFilter)(query),
        sort,
    };
}
