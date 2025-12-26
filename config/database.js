const mongoose = require('mongoose');

// Connect to MongoDB using backend's connection
const connectAdminDB = async () => {
    try {
        // Use the same MongoDB URI as backend
        const mongoURI = process.env.MONGO_URI || 'mongodb+srv://srusti_30:sandu30@cluster0.ccyaq6g.mongodb.net/petservice';
        
        await mongoose.connect(mongoURI);
        console.log('Admin module connected to MongoDB');
    } catch (error) {
        console.error('Admin DB connection error:', error);
    }
};

module.exports = connectAdminDB;
