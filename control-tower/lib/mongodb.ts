import mongoose from "mongoose"

const MONGODB_URI = process.env.MONGODB_URI;

async function dbConnect(){
    // Checked here rather than at module load, so `next build` and any page that
    // never touches the database can run without a Mongo URI configured.
    if(!MONGODB_URI){
        throw new Error("Please define MONGODB_URI env variable inside .env.local");
    }

    if(mongoose.connection.readyState >=1){
        return;
    }

    try{
        await mongoose.connect(MONGODB_URI!);
        console.log("MongoDB connected successfully!")
    }catch(err){
        console.error("MongoDB Connection Error:", err);
        throw err;
    }
}

export default dbConnect;
