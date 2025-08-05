import React, { useState } from 'react';
import { View, Button, Image } from 'react-native';
import * as ImagePicker from 'react-native-image-picker';
import { storage } from '../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const ImageUploader = ({ onUploadComplete }) => {
  const [imageUri, setImageUri] = useState(null);

  const pickImage = async () => {
    ImagePicker.launchImageLibrary({ mediaType: 'photo' }, async (response) => {
      if (response.assets && response.assets.length > 0) {
        const uri = response.assets[0].uri;
        setImageUri(uri);

        const responseBlob = await fetch(uri).then((res) => res.blob());
        const storageRef = ref(storage, `clothing/${Date.now()}.jpg`);
        await uploadBytes(storageRef, responseBlob);
        const downloadUrl = await getDownloadURL(storageRef);

        onUploadComplete(downloadUrl);
      }
    });
  };

  return (
    <View>
      <Button title="Upload Clothing Item" onPress={pickImage} />
      {imageUri && <Image source={{ uri: imageUri }} style={{ width: 100, height: 100 }} />}
    </View>
  );
};

export default ImageUploader;