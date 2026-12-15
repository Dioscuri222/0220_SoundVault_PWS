module.exports = (sequelize, DataTypes) => {
  const TransactionOffer = sequelize.define(
    "TransactionOffer",
    {
      id_offer: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      item_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      buyer_id: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      offered_price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
      },
      offer_type: {
        type: DataTypes.STRING(15),
        allowNull: false,
        validate: {
          isIn: [["NEGO", "DIRECT_BUY"]]
        }
      },
      status: {
        type: DataTypes.STRING(15),
        allowNull: false,
        defaultValue: "PENDING",
        validate: {
          isIn: [["PENDING", "ACCEPTED", "REJECTED", "CANCELLED", "COMPLETED"]]
        }
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      }
    },
    {
      tableName: "transaction_offers",
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at"
    }
  );

  TransactionOffer.associate = (models) => {
    TransactionOffer.belongsTo(models.ListingItem, {
      foreignKey: "item_id",
      as: "item"
    });
    TransactionOffer.belongsTo(models.User, {
      foreignKey: "buyer_id",
      as: "buyer"
    });
  };

  return TransactionOffer;
};
