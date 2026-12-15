module.exports = (sequelize, DataTypes) => {
  const Wishlist = sequelize.define(
    "Wishlist",
    {
      id_wishlist: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      item_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      notes: {
        type: DataTypes.STRING(200),
        allowNull: true
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      }
    },
    {
      tableName: "wishlists",
      timestamps: false,
      indexes: [
        {
          unique: true,
          fields: ["user_id", "item_id"]
        }
      ]
    }
  );

  Wishlist.associate = (models) => {
    Wishlist.belongsTo(models.User, {
      foreignKey: "user_id",
      as: "user"
    });
    Wishlist.belongsTo(models.ListingItem, {
      foreignKey: "item_id",
      as: "item"
    });
  };

  return Wishlist;
};
