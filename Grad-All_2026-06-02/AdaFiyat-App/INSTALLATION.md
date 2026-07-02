# Installation Guide

## Requirements

- Node.js (v14 or higher)
- npm or yarn
- Expo Go app on your mobile device

## Installation Steps

1. Extract the project files

2. Install dependencies:
```bash
npm install
```

3. Set up Firebase configuration:
   - Create a `.env` file in the root directory
   - Add your Firebase credentials (see `.env.example`)

4. Start the development server:
```bash
npm start
```

5. Scan the QR code with Expo Go app on your phone

## Firebase Setup

The app uses Firebase for authentication and database. Make sure you have:
- Firebase project created
- Firestore database enabled
- Authentication enabled (Email/Password)

## Running the App

After installation, you can run:
- `npm start` - Start the Expo development server
- `npm run android` - Run on Android emulator
- `npm run ios` - Run on iOS simulator (Mac only)

## Troubleshooting

If you encounter any issues:
- Delete `node_modules` folder and run `npm install` again
- Clear Expo cache: `expo start -c`
- Make sure your `.env` file has correct Firebase credentials
