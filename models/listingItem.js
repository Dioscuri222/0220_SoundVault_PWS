module.exports = (sequelize, DataTypes) => {
  const ListingItem = sequelize.define(
    "ListingItem",
    {
      id_item: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      seller_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      brand_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      item_name: {
        type: DataTypes.STRING(120),
        allowNull: false
      },
      category: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: {
          isIn: [["IEM", "DAC_AMP", "CABLE", "ACCESSORY"]]
        }
      },
      driver_type: {
        type: DataTypes.STRING(60),
        allowNull: false
      },
      connector_type: {
        type: DataTypes.STRING(40),
        allowNull: false
      },
      sound_signature: {
        type: DataTypes.STRING(50),
        allowNull: false
      },
      item_condition: {
        type: DataTypes.STRING(10),
        allowNull: false,
        validate: {
          isIn: [["NEW", "USED"]]
        }
      },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      status: {
        type: DataTypes.STRING(15),
        allowNull: false,
        defaultValue: "AVAILABLE",
        validate: {
          isIn: [["AVAILABLE", "RESERVED", "SOLD"]]
        }
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      }
    },
    {
      tableName: "listing_items",
      timestamps: false
    }
  );

  ListingItem.associate = (models) => {
    ListingItem.belongsTo(models.User, {
      foreignKey: "seller_id",
      as: "seller"
    });
    ListingItem.belongsTo(models.AudioBrand, {
      foreignKey: "brand_id",
      as: "brand"
    });
    ListingItem.hasMany(models.TransactionOffer, {
      foreignKey: "item_id",
      as: "offers"
    });
    ListingItem.hasMany(models.Wishlist, {
      foreignKey: "item_id",
      as: "wishlists"
    });
  };

  return ListingItem;
};
