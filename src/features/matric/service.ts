import MatricCounter from "./model";

interface GenerateMatricParams {
  admissionYear: number;
  centerId: string;
  zoneShortCode: string;
  centerShortCode: string;
  genderCode: string;
}

export const generateMatricNumber = async (params: GenerateMatricParams) => {
    const { admissionYear, centerId, zoneShortCode, centerShortCode, genderCode } = params;
    const counterId = `${admissionYear}_${centerId}`;

    const counter = await MatricCounter.findOneAndUpdate(
        { _id: counterId },
        { $inc: { lastSerial: 1 }, $setOnInsert: { year: admissionYear, centerId } },
        { new: true, upsert: true }
    ).lean();

    const serial = counter.lastSerial.toString().padStart(4, '0');
    const matricNumber = `${zoneShortCode}/${centerShortCode}/${genderCode}/${admissionYear}/${serial}`;

    return matricNumber;
};