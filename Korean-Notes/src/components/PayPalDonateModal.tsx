import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';

const PRESETS = [5, 10, 15];
const PAYPAL_ME_USER = 'KimyEunjiNari';

interface PayPalDonateModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccessThanks: (amount: number) => void;
}

export default function PayPalDonateModal({
  visible,
  onClose,
  onSuccessThanks,
}: PayPalDonateModalProps) {
  const [selectedPreset, setSelectedPreset] = useState<number | null>(10);
  const [customAmount, setCustomAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const finalAmount =
    customAmount.trim() !== '' ? parseFloat(customAmount) : Number(selectedPreset || 0);

  const handleOpenPayPal = async () => {
    setErrorMsg('');
    if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
      setErrorMsg('Elige $5, $10, $15 o escribe una cantidad mayor a 0.');
      return;
    }

    setLoading(true);
    try {
      const amountFormatted = Number.isInteger(finalAmount)
        ? String(finalAmount)
        : finalAmount.toFixed(2);
      const url = `https://paypal.me/${PAYPAL_ME_USER}/${amountFormatted}`;

      await WebBrowser.openBrowserAsync(url);

      const donated = finalAmount;
      setCustomAmount('');
      setSelectedPreset(10);
      setErrorMsg('');
      onClose();
      onSuccessThanks(donated);
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo abrir la interfaz de PayPal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.box}>
          <Text style={styles.title}>Apoyar Korean Notes ☕</Text>
          <Text style={styles.subtitle}>Elige una cantidad o escribe el monto:</Text>

          <View style={styles.row}>
            {PRESETS.map((amt) => {
              const active = customAmount === '' && selectedPreset === amt;
              return (
                <TouchableOpacity
                  key={amt}
                  style={[styles.chip, active && styles.chipActive]}
                  disabled={loading}
                  onPress={() => {
                    setCustomAmount('');
                    setSelectedPreset(amt);
                    setErrorMsg('');
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>${amt}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Otra cantidad (ej. 25)"
            placeholderTextColor="#666"
            keyboardType="numeric"
            editable={!loading}
            value={customAmount}
            onChangeText={(txt) => {
              setCustomAmount(txt.replace(/[^0-9.]/g, ''));
              setSelectedPreset(null);
              setErrorMsg('');
            }}
          />

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <TouchableOpacity
            style={[styles.payBtn, loading && styles.disabledBtn]}
            onPress={handleOpenPayPal}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.payBtnText}>
                Abrir PayPal (${Number.isFinite(finalAmount) && finalAmount > 0 ? finalAmount : 0})
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
            <Text style={styles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  box: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#181818',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#333',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#aaa',
    marginBottom: 16,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#222',
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: '#208AEF',
    borderColor: '#208AEF',
  },
  chipText: {
    color: '#ddd',
    fontWeight: 'bold',
    fontSize: 14,
  },
  chipTextActive: {
    color: '#fff',
  },
  input: {
    backgroundColor: '#222',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 14,
    marginBottom: 12,
  },
  errorText: {
    color: '#e74c3c',
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
  payBtn: {
    backgroundColor: '#208AEF',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  payBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  cancelBtn: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelText: {
    color: '#999',
    fontSize: 14,
  },
});