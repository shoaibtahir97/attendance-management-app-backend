import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const connectionInstance = await mongoose.connect(
      `${process.env.MONGODB_URI}`
    );
    console.log("connectionInstance", connectionInstance);
    console.log(
      `\n MONGODB Connected !! DB HOST: ${connectionInstance.connection.host}`
    );
  } catch (err) {
    console.log(`DB Connection ERROR: ${err}`);
    process.exit(1);
  }
};

export default connectDB;
