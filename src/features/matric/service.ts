import MatricCounter from "./model";

export const generateMatricNumber = async (year: number, departmentCode: string) => {
    const counterId = `${year}_${departmentCode}`;

    const counter = await MatricCounter.findOneAndUpdate(
        { _id: counterId },
        { $inc: { lastSerial: 1 }, $setOnInsert: { year, departmentCode } },
        { new: true, upsert: true }
    ).lean();

    const serial = counter.lastSerial.toString().padStart(4, '0');
    const matricNumber = `${year}${departmentCode}${serial}`;

    return matricNumber;
};