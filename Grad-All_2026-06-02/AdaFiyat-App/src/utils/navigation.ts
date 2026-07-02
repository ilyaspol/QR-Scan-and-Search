// ============================================
// AdaFiyat — Güvenli geri gitme yardımcısı
// ----------------------------------------------------------------
// react-navigation, geri gidilecek bir ekran (stack geçmişi) yokken
// navigation.goBack() çağrıldığında "The action 'GO_BACK' was not handled"
// uyarısı üretir. Örn. uygulamaya doğrudan bir ekranla girildiğinde veya
// reset/replace sonrası. Bu yardımcı önce canGoBack() ile kontrol eder;
// geçmiş yoksa ana ekrana (Home) yönlendirir.
// ============================================

export function goBackOrHome(navigation: any, fallbackRoute: string = 'Home') {
    if (navigation?.canGoBack?.()) {
        navigation.goBack();
    } else {
        navigation.navigate(fallbackRoute);
    }
}
