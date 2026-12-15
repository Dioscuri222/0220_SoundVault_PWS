module.exports = (sequelize, DataTypes) => {
  const AudioBrand = sequelize.define(
    "AudioBrand",
    {
      id_brand: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      brand_name: {
        type: DataTypes.STRING(80),
        allowNull: false,
        unique: true
      },
      country_origin: {
        type: DataTypes.STRING(60),
        allowNull: false
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      created_by: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "audio_brands",
      timestamps: false
    }
  );

  AudioBrand.associate = (models) => {
    AudioBrand.belongsTo(models.User, {
      foreignKey: "created_by",
      as: "creator"
    });
    AudioBrand.hasMany(models.ListingItem, {
      foreignKey: "brand_id",
      as: "listings"
    });
  };

  return AudioBrand;
};
