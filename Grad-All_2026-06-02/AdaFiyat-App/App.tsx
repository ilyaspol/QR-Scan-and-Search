import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LanguageProvider } from './src/context/LanguageContext';
import { RegisterScreen } from './src/screens/auth/RegisterScreen';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { HomeScreen } from './src/screens/main/HomeScreen';
import ScannerScreen from './src/screens/scanner/ScannerScreen';
import SearchScreen from './src/screens/search/SearchScreen';
import ProductDetailsScreen from './src/screens/product/ProductDetailsScreen';
import FavoritesScreen from './src/screens/favorites/FavoritesScreen';
import { ReportScreen } from './src/screens/report/ReportScreen';
import { NearbyScreen } from './src/screens/nearby/NearbyScreen';
import CategoryProductsScreen from './src/screens/product/CategoryProductsScreen';
import CartScreen from './src/screens/cart/CartScreen';
import DealsScreen from './src/screens/deals/DealsScreen';
import AssistantScreen from './src/screens/assistant/AssistantScreen';
import MyReportsScreen from './src/screens/report/MyReportsScreen';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { Product } from './src/services/productService';
import { Category } from './src/services/categoryService';

type AuthStackParamList = {
  Register: undefined;
  Login: undefined;
};

type MainStackParamList = {
  Home: undefined;
  Scanner: undefined;
  Search: undefined;
  ProductDetails: { product: Product };
  Favorites: undefined;
  Report: undefined;
  Nearby: undefined;
  CategoryProducts: { category: Category };
  Cart: undefined;
  Deals: undefined;
  Assistant: undefined;
  MyReports: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

const AuthNavigator = () => (
  <AuthStack.Navigator initialRouteName="Register" screenOptions={{ headerShown: false }}>
    <AuthStack.Screen name="Register" component={RegisterScreen} />
    <AuthStack.Screen name="Login" component={LoginScreen} />
  </AuthStack.Navigator>
);

const MainNavigator = () => (
  <MainStack.Navigator screenOptions={{ headerShown: false }}>
    <MainStack.Screen name="Home" component={HomeScreen} />
    <MainStack.Screen name="Scanner" component={ScannerScreen} />
    <MainStack.Screen name="Search" component={SearchScreen} />
    <MainStack.Screen name="ProductDetails" component={ProductDetailsScreen} />
    <MainStack.Screen name="Favorites" component={FavoritesScreen} />
    <MainStack.Screen name="Report" component={ReportScreen} />
    <MainStack.Screen name="Nearby" component={NearbyScreen} />
    <MainStack.Screen name="CategoryProducts" component={CategoryProductsScreen} />
    <MainStack.Screen name="Cart" component={CartScreen} />
    <MainStack.Screen name="Deals" component={DealsScreen} />
    <MainStack.Screen name="Assistant" component={AssistantScreen} />
    <MainStack.Screen name="MyReports" component={MyReportsScreen} />
  </MainStack.Navigator>
);

const AppNavigator = () => {
  const { user, isGuest, loading } = useAuth();
  const { colors, theme } = useTheme();

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {user || isGuest ? <MainNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <AppNavigator />
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
