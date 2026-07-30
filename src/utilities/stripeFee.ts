import { Settings } from "../features/settings/model";

export const getStripeFeeConfig = async (): Promise<{
  percentage: number;
  fixedFee: number;
}> => {
  const settings = await Settings.findOne();
  return {
    percentage: settings?.stripeFeePercentage ?? 3.5,
    fixedFee: settings?.stripeFixedFee ?? 30,
  };
};

export const calculateGrossAmount = (
  netAmount: number,
  percentage: number,
  fixedFee: number,
): number => {
  if (percentage <= 0 && fixedFee <= 0) return netAmount;
  return Math.ceil((netAmount + fixedFee) / (1 - percentage / 100));
};

export const calculateStripeFeeAmount = (
  netAmount: number,
  percentage: number,
  fixedFee: number,
): number => {
  const gross = calculateGrossAmount(netAmount, percentage, fixedFee);
  return gross - netAmount;
};
