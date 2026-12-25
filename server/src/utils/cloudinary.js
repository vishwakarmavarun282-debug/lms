import { v2 as cloudinary } from "cloudinary";
import { configDotenv } from "dotenv";

configDotenv({});

// Check and load env variables
cloudinary.config({
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
});

// Method to upload media
export const uploadMedia = async (file) => {
  try {
    const uploadResponse = await cloudinary.uploader.upload(file, {
      resource_type: "auto",
    });
    return uploadResponse;
  } catch (error) {
    console.log("Error in uploading media to cloudinary");
    console.error(error);
  }
};

// Method to delete media
export const deleteMediaFromCloudinary = async (publicId) => {
  try {
    const deleteResponse = await cloudinary.uploader.destroy(publicId);
    return deleteResponse;
  } catch (error) {
    console.log("Error in deleting media from cloudinary");
    console.error(error);
  }
};

// Method to delete video
export const deleteVideoFromCloudinary = async (publicId) => {
  try {
    const deleteVideoResponse = await cloudinary.uploader.destroy(publicId, {
      resource_type: "video",
    });
    return deleteVideoResponse;
  } catch (error) {
    console.log("Error in deleting video from cloudinary");
    console.error(error);
  }
};
