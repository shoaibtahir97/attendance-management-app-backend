import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const getPublicId = (image_URL: string) =>
  image_URL?.split("/")?.pop()?.split(".")[0];

const uploadOnCloudinary = async (
  localFilePath: string,
  folderName: string
) => {
  try {
    if (!localFilePath) {
      return new Error("File not found");
    }
    const uploadedFile = await cloudinary.uploader.upload(localFilePath, {
      resource_type: "auto",
      invalidate: true,
      folder: folderName,
    });
    fs.unlinkSync(localFilePath);
    return uploadedFile.secure_url;
  } catch (err) {
    fs.unlinkSync(localFilePath);
    console.log(`Cloudinary file failed to upload ${err}`);
    return null;
  }
};

const deleteFromCloudinary = async (
  cloudinaryUrl: string,
  folderName: string
) => {
  const publicId = getPublicId(cloudinaryUrl)!;
  await cloudinary.uploader
    .destroy(`${folderName}/${publicId}`, { invalidate: true })
    .then((res) => {
      if (res.result === "ok") {
        return "File Deleted Successfully";
      } else {
        throw new Error(res.result);
      }
    })
    .catch((err) => {
      return err;
    });
};

const updateFileOnCloudinary = async (
  localFilePath: string,
  cloudinaryUrl: string,
  folderName: string
) => {
  try {
    if (!localFilePath) {
      return new Error("File not found");
    }
    if (!cloudinaryUrl) {
      return new Error("Cloudinary public URL not found");
    }

    const publicId = getPublicId(cloudinaryUrl);

    const uploadedFile = await cloudinary.uploader.upload(localFilePath, {
      public_id: `${folderName}/${publicId}`,
      invalidate: true,
      overwrite: true,
    });
    fs.unlinkSync(localFilePath);
    return uploadedFile.secure_url;
  } catch (err) {
    fs.unlinkSync(localFilePath);
    console.log(`Cloudinary file failed to upload ${err}`);
    return null;
  }
};

export { deleteFromCloudinary, updateFileOnCloudinary, uploadOnCloudinary };
