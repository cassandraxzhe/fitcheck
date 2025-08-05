import React from 'react';
import { View } from 'react-native';
import ImageUploader from '../components/ImageUploader';
import { addClothingItem } from '../api/addClothingItem';
import { autoTagImage } from '../api/autoTagImage';

const AddItemScreen = ({ userId }) => {
  const handleUpload = async (url) => {
    const aiTags = await autoTagImage(url);

    const metadata = {
      type: 'unknown',
      color: 'unknown',
      season: 'unknown',
      tags: [],
      notes: aiTags,
    };

    await addClothingItem(userId, url, metadata);
  };

  return (
    <View>
      <ImageUploader onUploadComplete={handleUpload} />
    </View>
  );
};

export default AddItemScreen;