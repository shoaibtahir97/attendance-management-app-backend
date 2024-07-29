import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET, // Click 'View Credentials' below to copy your API secret
});

const uploadOnCloudinary = async (localFilePath: string) => {
  try {
    if (!localFilePath) return new Error("File not found");
    // Upload on Cloudinary
    const uploadedFile = await cloudinary.uploader.upload(localFilePath, {
      resource_type: "auto",
    });
    fs.unlinkSync(localFilePath);
    return uploadedFile.url;
  } catch (error) {
    fs.unlinkSync(localFilePath); //remove locally saved temporary file if file upload operation got failed
    console.log(`Cloudinary file upload FAILED, ${error}`);
    return null;
  }
};

export { uploadOnCloudinary };
