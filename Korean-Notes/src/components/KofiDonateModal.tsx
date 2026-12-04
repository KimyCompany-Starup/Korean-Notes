import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const KOFI_USERNAME = 'kimyminji';

interface KofiDonateModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccessThanks: () => void;
}

export default function KofiDonateModal({
  visible,
  onClose,
  onSuccessThanks,
}: KofiDonateModalProps) {
  const [loading, setLoading] = useState(true);

  const kofiWidgetUrl = `https://ko-fi.com/${KOFI_USERNAME}/?hidefeed=true&widget=true&embed=true`;

  const handleDone = () => {
    setLoading(true);
    onClose();
    onSuccessThanks();
  };

  const handleClose = () => {
    setLoading(true);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={handleClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Apoyar en Ko-fi ☕</Text>
            <Text style={styles.headerSubtitle}>@{KOFI_USERNAME}</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
            <Text style={styles.closeBtnText}>✕ Cerrar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.webviewWrapper}>
          {loading && (
            <View style={styles.loaderOverlay}>
              <ActivityIndicator size="large" color="#FF5E5B" />
              <Text style={styles.loaderText}>Cargando widget de apoyo...</Text>
            </View>
          )}

          <WebView
            source={{ uri: kofiWidgetUrl }}
            style={styles.webview}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => setLoading(false)}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            sharedCookiesEnabled={true}
            thirdPartyCookiesEnabled={true}
          />
        </View>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.thanksBtn} onPress={handleDone}>
            <Text style={styles.thanksBtnText}>Listo / Ya envié mi apoyo 💚</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#181818',
    borderBottomWidth: 1,
    borderBottomColor: '#2c2c2c',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#999',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: '#2a2a2a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  closeBtnText: {
    color: '#eee',
    fontWeight: 'bold',
    fontSize: 13,
  },
  webviewWrapper: {
    flex: 1,
    backgroundColor: '#fff',
  },
  webview: {
    flex: 1,
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#121212',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  loaderText: {
    color: '#ccc',
    marginTop: 10,
    fontSize: 14,
  },
  footer: {
    padding: 14,
    backgroundColor: '#181818',
    borderTopWidth: 1,
    borderTopColor: '#2c2c2c',
  },
  thanksBtn: {
    backgroundColor: '#FF5E5B',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  thanksBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});