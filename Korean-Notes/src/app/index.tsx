import React, { useState, useRef } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { styles } from '../styles';
import KofiDonateModal from '../components/KofiDonateModal';

const STORAGE_KEY = '@korean_notes_data';

// --- Configuración Dinámica para Groq ---
const getGroqConfig = () => {
  const extra = Constants.expoConfig?.extra || {};

  const apiKey = (extra.EXPO_PUBLIC_GROQ_API_KEY || process.env.EXPO_PUBLIC_GROQ_API_KEY || '').trim();
  const model = (
    extra.EXPO_PUBLIC_GROQ_MODEL ||
    process.env.EXPO_PUBLIC_GROQ_MODEL ||
    'qwen/qwen3.8-27b'
  ).trim();

  return { apiKey, model };
};

export default function HomeScreen() {
  const [inputWord, setInputWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastSaved, setLastSaved] = useState<any | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'success' | 'error'>('success');

  const [donateModalVisible, setDonateModalVisible] = useState(false);

  const showAlert = (title: string, message: string, type: 'success' | 'error') => {
    setModalTitle(title);
    setModalMessage(message);
    setModalType(type);
    setModalVisible(true);
  };

  const triggerLastSavedAnimation = (data: any) => {
    setLastSaved(data);
    fadeAnim.setValue(0);

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }).start(() => {
        setLastSaved(null);
      });
    }, 8000);
  };

  const getFriendlyErrorMessage = (errorMsg: string): string => {
    const lower = errorMsg.toLowerCase();
    if (lower.includes('network') || lower.includes('fetch') || lower.includes('failed to fetch')) {
      return 'No pudimos conectarnos a la red. Por favor, revisa tu conexión a internet e inténtalo nuevamente.';
    }
    if (lower.includes('rate limit') || lower.includes('429') || lower.includes('tokens')) {
      return 'El servicio alcanzó el límite de tokens por minuto. Espera unos segundos e inténtalo de nuevo.';
    }
    return 'No pudimos procesar tu nota en este momento. Por favor, inténtalo de nuevo en unos instantes.';
  };

  const handleSaveWord = async () => {
    const cleanInput = inputWord.trim();
    if (!cleanInput) {
      showAlert('Campo vacío', 'Escribe una palabra o frase en coreano para organizar.', 'error');
      return;
    }

    const { apiKey, model } = getGroqConfig();
    if (!apiKey) {
      showAlert(
        'Servicio no disponible',
        'No pudimos conectar con el servicio de organización en este momento. Inténtalo más tarde.',
        'error'
      );
      return;
    }

    setLoading(true);
    Keyboard.dismiss();

    const prompt = `Analiza "${cleanInput}" en coreano y responde SOLO en JSON plano (sin markdown):
{
  "tema": "Categoría en español (ej. Saludos, Comida, Verbos)",
  "emoji": "1 emoji del tema o vacío",
  "palabraCoreana": "Palabra o frase en hangul",
  "significado": "Traducción al español",
  "fraseEjemplo": "Ejemplo corto en hangul",
  "significadoFrase": "Traducción del ejemplo al español",
  "pronunciacion": "1. Palabra: (romanización / pronunciación). 2. Frase: (romanización / pronunciación). 3. Tips breves de batchim/fonética."
}`;

    const maxRetries = 3;
    let attempt = 0;
    let success = false;
    let lastError: any = null;

    while (attempt < maxRetries && !success) {
      try {
        attempt++;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: model,
            messages: [
              {
                role: 'system',
                content: 'Responde únicamente con JSON plano válido, breve y sin markdown.',
              },
              { role: 'user', content: prompt },
            ],
            response_format: { type: 'json_object' },
            max_tokens: 450,
            temperature: 0.3,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error?.message || 'Error de conexión');
        }

        const textResponse = data.choices?.[0]?.message?.content;
        if (!textResponse) throw new Error('Respuesta no válida');

        const cleanedJsonString = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsedData = JSON.parse(cleanedJsonString);

        const existingDataJSON = await AsyncStorage.getItem(STORAGE_KEY);
        const existingData = existingDataJSON ? JSON.parse(existingDataJSON) : [];

        const palabraNueva = parsedData.palabraCoreana.trim().toLowerCase();
        const yaExiste = existingData.some(
          (nota: any) => nota.palabraCoreana.trim().toLowerCase() === palabraNueva
        );

        if (yaExiste) {
          showAlert(
            'Palabra duplicada',
            `"${parsedData.palabraCoreana}" ya está guardada en tus notas.`,
            'error'
          );
          setLoading(false);
          return;
        }

        const newData = [parsedData, ...existingData];
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newData));

        setInputWord('');
        triggerLastSavedAnimation(parsedData);
        showAlert('¡Guardado!', 'Palabra organizada y guardada correctamente.', 'success');

        success = true;
      } catch (error: any) {
        lastError = error;
        console.warn(`Intento ${attempt} fallido en Korean-Notes. Reintentando...`);

        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }
    }

    if (!success) {
      console.error('Error tras reintentos:', lastError);
      const friendlyMsg = getFriendlyErrorMessage(lastError?.message || '');
      showAlert('¡Ups!', friendlyMsg, 'error');
    }

    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* Botón grande y llamativo en la esquina superior derecha */}
      <View
        style={{
          position: 'absolute',
          top: Platform.OS === 'ios' ? 54 : 36,
          right: 20,
          zIndex: 20,
        }}
      >
        <TouchableOpacity
          onPress={() => setDonateModalVisible(true)}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#FF5E5B',
            paddingHorizontal: 18,
            paddingVertical: 11,
            borderRadius: 14,
            shadowColor: '#FF5E5B',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.4,
            shadowRadius: 8,
            elevation: 7,
          }}
        >
          <Text style={{ fontSize: 17, marginRight: 6 }}>☕</Text>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 0.3 }}>
            Apoyar
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.inner}>
            <Text style={styles.title}>Korean Notes 🇰🇷</Text>

            <Text style={styles.subtitle}>
              Escribe una palabra, verbo o frase en coreano. La IA la clasificará automáticamente en tu
              libreta.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Ejemplo: '안녕하세요' o '저는 학생이에요'"
              placeholderTextColor="#666"
              value={inputWord}
              onChangeText={setInputWord}
              multiline
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleSaveWord}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Organizar con IA</Text>
              )}
            </TouchableOpacity>

            {lastSaved && (
              <Animated.View style={[styles.card, { marginTop: 24, opacity: fadeAnim }]}>
                <Text style={styles.cardTitle}>
                  {lastSaved.emoji} {lastSaved.tema} — Recién agregada
                </Text>
                <Text style={styles.koreanText}>{lastSaved.palabraCoreana}</Text>
                <Text style={styles.translationText}>{lastSaved.significado}</Text>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>

      <KofiDonateModal
        visible={donateModalVisible}
        onClose={() => setDonateModalVisible(false)}
        onSuccessThanks={() =>
          showAlert(
            '¡Muchas gracias! 🎉',
            '¡Gracias por apoyar Korean Notes en Ko-fi!',
            'success'
          )
        }
      />

      <Modal transparent={true} visible={modalVisible} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text
              style={[
                styles.modalTitle,
                { color: modalType === 'success' ? '#2ecc71' : '#e74c3c' },
              ]}
            >
              {modalTitle}
            </Text>
            <Text style={styles.modalMessage}>{modalMessage}</Text>
            <TouchableOpacity
              style={[
                styles.modalButton,
                { backgroundColor: modalType === 'success' ? '#2ecc71' : '#e74c3c' },
              ]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalButtonText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}