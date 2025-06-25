"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.paginateQuery = paginateQuery;
function paginateQuery(model_1) {
    return __awaiter(this, arguments, void 0, function* (model, query = {}, options = {}) {
        const { page, limit, sort = {}, populate, lean = true, } = options;
        let dbQuery = model.find(query).sort(sort);
        if (populate)
            dbQuery = dbQuery.populate(populate);
        if (lean)
            dbQuery = dbQuery.lean();
        // 🌀 Hybrid Logic
        if (page && limit) {
            const skip = (page - 1) * limit;
            dbQuery = dbQuery.skip(skip).limit(limit);
            const [docs, totalItems] = yield Promise.all([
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
        const docs = yield dbQuery.exec();
        return {
            docs,
            totalItems: docs.length,
            totalPages: 1,
            page: 1,
            pageSize: docs.length,
            next: null,
            prev: null,
        };
    });
}
