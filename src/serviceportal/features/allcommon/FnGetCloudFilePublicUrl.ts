import { axiosInterceptorForThirdPartyApis } from "../../shared/interceptors/Interceptor";
import { FnGetEnvVariableByKey } from "../../appcontainer/allcommon/FnGetEnvVariableByKey";
import { envVarEnums } from "../../appcontainer/alldefaultprops/DefaultPropsAppContainer";

const getCloudBucket = (): string =>
    FnGetEnvVariableByKey("FIREBASE_BUCKET") ?? "n20-bucket-01";
/** Unsigned public-url requests use this validation code (see storage API). */
const getCloudValidationCode = (): string =>
    FnGetEnvVariableByKey("VALIDATION_CODE") ?? "validation-code";
const getPublicUrlPath = (): string =>
    FnGetEnvVariableByKey("PUBLIC_URL_PATH") ?? "/api/files/download/public-url";
const getDefaultBaseFolder = (): string =>
    FnGetEnvVariableByKey("FIREBASE_SMBASEFOLDER") ?? "sm";
const getDefaultFolder = (): string =>
    FnGetEnvVariableByKey("DEFAULT_FOLDER") ?? "brochures";
const FALLBACK_CLOUDRUN_URL = "https://n20-storage-cloudrun-mkvwooi2sa-uc.a.run.app";

const CLOUD_BUCKET = getCloudBucket();
const CLOUD_VALIDATION_CODE = getCloudValidationCode();
const DEFAULT_BASE_FOLDER = getDefaultBaseFolder();
const DEFAULT_FOLDER = getDefaultFolder();

interface ICloudPublicUrlResponse {
    success?: boolean;
    publicUrl?: string;
    filename?: string;
    folder?: string;
    filePath?: string;
}

interface ICloudFilePublicUrlOptions {
    folder?: string;
    baseFolder?: string;
    bucketName?: string;
}

/* Resolves a cloud storage public URL (unsigned) for launch / download. */
const FnGetCloudFilePublicUrl = async (
    filename: string,
    options?: ICloudFilePublicUrlOptions
): Promise<string> => {
    const trimmedName = filename.trim();
    if (!trimmedName) {
        throw new Error("FnGetCloudFilePublicUrl: filename is required");
    }

    const baseUrl = (
        FnGetEnvVariableByKey(envVarEnums.BASE_URL_LIB) ?? FALLBACK_CLOUDRUN_URL
    ).replace(/\/+$/, "");

    const body = {
        validationCode: getCloudValidationCode(),
        baseFolder: options?.baseFolder ?? getDefaultBaseFolder(),
        bucketName: options?.bucketName ?? getCloudBucket(),
        folder: options?.folder ?? getDefaultFolder(),
        filename: trimmedName,
    };

    const response = await axiosInterceptorForThirdPartyApis(
        `${baseUrl}${getPublicUrlPath()}`,
        body,
        "POST"
    ) as ICloudPublicUrlResponse;

    if (!response?.publicUrl) {
        throw new Error(`No publicUrl returned for ${trimmedName}`);
    }

    return response.publicUrl;
};

export {
    FnGetCloudFilePublicUrl,
    CLOUD_BUCKET,
    CLOUD_VALIDATION_CODE,
    DEFAULT_BASE_FOLDER,
    DEFAULT_FOLDER,
};
export type { ICloudFilePublicUrlOptions, ICloudPublicUrlResponse };
