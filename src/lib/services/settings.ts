import { db } from "@/lib/db";

export type SettingValueType = "NUMBER" | "BOOLEAN" | "STRING" | "JSON";

export interface PlatformSettingValue {
  id: string;
  key: string;
  value: string;
  valueType: SettingValueType;
  description: string;
  updatedAt: Date;
}

function parseValue(value: string, valueType: SettingValueType): unknown {
  switch (valueType) {
    case "NUMBER":
      return Number(value);
    case "BOOLEAN":
      return value === "true";
    case "JSON":
      return JSON.parse(value);
    case "STRING":
    default:
      return value;
  }
}

export async function getSetting(key: string): Promise<PlatformSettingValue | null> {
  const setting = await db.platformSetting.findUnique({
    where: { key },
  });
  return setting as PlatformSettingValue | null;
}

export async function getSettingValue<T = unknown>(key: string): Promise<T | null> {
  const setting = await getSetting(key);
  if (!setting) return null;
  return parseValue(setting.value, setting.valueType) as T;
}

export async function getAllSettings(): Promise<PlatformSettingValue[]> {
  const settings = await db.platformSetting.findMany({
    orderBy: { key: "asc" },
  });
  return settings as PlatformSettingValue[];
}

export async function setSetting(
  key: string,
  value: unknown,
  valueType: SettingValueType,
  description: string,
  updatedByUserId: string
): Promise<PlatformSettingValue> {
  const serializedValue = valueType === "JSON" ? JSON.stringify(value) : String(value);

  const setting = await db.platformSetting.upsert({
    where: { key },
    update: {
      value: serializedValue,
      valueType,
      description,
      updatedByUserId,
      updatedAt: new Date(),
    },
    create: {
      key,
      value: serializedValue,
      valueType,
      description,
      updatedByUserId,
    },
  });

  return setting as PlatformSettingValue;
}

export async function getNumberSetting(key: string, defaultValue: number): Promise<number> {
  const value = await getSettingValue<number>(key);
  return value ?? defaultValue;
}

export async function getBooleanSetting(key: string, defaultValue: boolean): Promise<boolean> {
  const value = await getSettingValue<boolean>(key);
  return value ?? defaultValue;
}

export async function getStringSetting(key: string, defaultValue: string): Promise<string> {
  const value = await getSettingValue<string>(key);
  return value ?? defaultValue;
}
