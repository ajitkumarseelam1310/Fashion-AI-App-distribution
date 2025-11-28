/******/ (() => { // webpackBootstrap
/******/ 	var __webpack_modules__ = ({

/***/ 4:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const router = express.Router();

const authRoutes = __webpack_require__(440);
const aiRoutes = __webpack_require__(16);
const userRoutes = __webpack_require__(36);
const outfitRoutes = __webpack_require__(971);

router.use('/users/:userId/outfits', outfitRoutes);

router.use('/auth', authRoutes);
router.use('/ai', aiRoutes);
router.use('/users', userRoutes);

module.exports = router;

/***/ }),

/***/ 16:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const aiController = __webpack_require__(233);
const { requireAuth } = __webpack_require__(78);
const router = express.Router();

router.post('/analyze-image', requireAuth, aiController.analyzeImage);
router.post('/generate-outfits', requireAuth, aiController.generateOutfits);
router.get('/trends', requireAuth, aiController.getTrends);
router.post('/personalize', requireAuth, aiController.personalize);
router.get('/style-match', requireAuth, aiController.getStyleMatch);

module.exports = router;

/***/ }),

/***/ 31:
/***/ ((module) => {

"use strict";
module.exports = require("sequelize");

/***/ }),

/***/ 36:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const router = express.Router();
const itemRoutes = __webpack_require__(792);
const UserController = __webpack_require__(316);
const { requireAuth } = __webpack_require__(78);

router.get('/', requireAuth, UserController.getAllUsers);
router.head('/:userId', requireAuth, UserController.checkUserExists);
router.get('/:userId', requireAuth, UserController.getUser);
router.post('/:userId', requireAuth, UserController.createUser);
router.put('/:userId', requireAuth, UserController.updateUser);
router.delete('/:userId', requireAuth, UserController.deleteUser);
router.put('/:userId/preferences', requireAuth, UserController.updateUserPreferences);
router.use('/:userId/items', requireAuth, itemRoutes);

module.exports = router;

/***/ }),

/***/ 78:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { authService } = __webpack_require__(582);

const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'Authorization token required'
      });
    }
   
    const token = authHeader.trim();
    
    const result = await authService.validateToken(token);
    
    req.user = result.user;
    req.tokenInfo = {
      iat: result.iat,
      exp: result.exp
    };
    
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.message
    });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const result = await authService.validateToken(token);
      
      req.user = result.user;
      req.tokenInfo = {
        iat: result.iat,
        exp: result.exp
      };
    }
    
    next();
  } catch (error) {
    next();
  }
};

module.exports = {
  requireAuth,
  optionalAuth
};

/***/ }),

/***/ 88:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const BaseService = __webpack_require__(170);
const { Outfit } = __webpack_require__(760);
const { v4: uuidv4 } = __webpack_require__(903);

class OutfitService extends BaseService {
  constructor() {
    super('OutfitService');
  }

  parseJsonSafely(jsonString) {
    if (!jsonString) return [];
    
    if (typeof jsonString === 'string' && jsonString.startsWith('{') && jsonString.endsWith('}') && !jsonString.includes('[')) {
      try {
        const items = jsonString.slice(1, -1).split(',').filter(item => item.trim());
        const result = items.map(item => item.trim());
        return result;
      } catch (error) {
        return [];
      }
    }
    
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      return [];
    }
  }

  async getAllOutfitsByUser(userId) {
    try {
      const { sequelize } = __webpack_require__(760);
      const outfits = await sequelize.query(`
        SELECT outfitid, userid, description, score, source, s3url, 
               createdatetime, updatedatetime, 
               COALESCE(items, '[]') as items
        FROM outfit 
        WHERE userid = :userId 
        ORDER BY createdatetime DESC
      `, {
        replacements: { userId },
        type: sequelize.QueryTypes.SELECT
      });

      const formattedOutfits = outfits.map(outfit => {
        try {
          const outfitData = outfit;
          return {
            outfitId: outfitData.outfitid,
            userId: outfitData.userid,
            description: outfitData.description,
            score: outfitData.score,
            source: outfitData.source,
            s3Url: outfitData.s3url,
            createDateTime: outfitData.createdatetime,
            updateDateTime: outfitData.updatedatetime,
            items: this.parseJsonSafely(outfitData.items),
            color: outfitData.color,
            season: outfitData.season,
            style: outfitData.style || [],
            occassion: outfitData.occassion || []
          };
        } catch (error) {
          return {
            outfitId: outfit.outfitid || 'unknown',
            userId: outfit.userid || userId,
            description: outfit.description || 'Unknown',
            score: outfit.score || 0,
            source: outfit.source || 'unknown',
            s3Url: outfit.s3url || '',
            createDateTime: outfit.createdatetime || new Date(),
            updateDateTime: outfit.updatedatetime || new Date(),
            items: []
          };
        }
      });

      return {
        success: true,
        message: 'Outfits retrieved successfully',
        data: { outfits: formattedOutfits }
      };

    } catch (error) {
      const serviceError = new Error(`Failed to retrieve outfits: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async getOutfitById(outfitId, userId) {
    try {
      const outfit = await Outfit.findOne({
        where: { 
          outfitid: outfitId,
          userid: userId 
        }
      });

      if (!outfit) {
        const error = new Error('Outfit not found');
        error.statusCode = 404;
        throw error;
      }

      const outfitData = outfit.toJSON();
      return {
        success: true,
        message: 'Outfit retrieved successfully',
        data: {
          outfitId: outfitData.outfitid,
          userId: outfitData.userid,
          description: outfitData.description,
          score: outfitData.score,
          source: outfitData.source,
          s3Url: outfitData.s3url,
          createDateTime: outfitData.createdatetime,
          updateDateTime: outfitData.updatedatetime,
          items: this.parseJsonSafely(outfitData.items),
          color: outfitData.color,
          season: outfitData.season,
          style: outfitData.style || [],
          occassion: outfitData.occassion || []
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      const serviceError = new Error(`Failed to retrieve outfit: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async createMultipleOutfits(userId, outfitsData) {
    try {
      if (!Array.isArray(outfitsData) || outfitsData.length === 0) {
        const error = new Error('Outfits array is required and must not be empty');
        error.statusCode = 400;
        throw error;
      }

      const createdOutfits = [];
      const errors = [];
      const currentDateTime = new Date();

      for (let i = 0; i < outfitsData.length; i++) {
        try {
          const outfitData = outfitsData[i];
          
          if (!outfitData.outfitId) {
            outfitData.outfitId = uuidv4();
          }

          const processedOutfitData = {
            outfitid: outfitData.outfitId,
            userid: userId,
            description: outfitData.description,
            score: outfitData.score,
            source: outfitData.source,
            s3url: outfitData.s3Url,
            items: Array.isArray(outfitData.items) 
              ? JSON.stringify(outfitData.items) 
              : outfitData.items,
            createdatetime: currentDateTime,
            updatedatetime: currentDateTime
          };

          const existingOutfit = await Outfit.findOne({
            where: {
              outfitid: processedOutfitData.outfitid,
              userid: userId
            }
          });

          if (existingOutfit) {
            errors.push({
              index: i,
              outfitId: processedOutfitData.outfitid,
              error: 'Outfit with this ID already exists'
            });
            continue;
          }

          const newOutfit = await Outfit.create(processedOutfitData);
          const outfitResult = newOutfit.toJSON();

          createdOutfits.push({
            outfitId: outfitResult.outfitid,
            userId: outfitResult.userid,
            description: outfitResult.description,
            score: outfitResult.score,
            source: outfitResult.source,
            s3Url: outfitResult.s3url,
            createDateTime: outfitResult.createdatetime,
            updateDateTime: outfitResult.updatedatetime,
            items: this.parseJsonSafely(outfitResult.items),
            color: outfitResult.color,
            season: outfitResult.season,
            style: outfitResult.style || [],
            occassion: outfitResult.occassion || []
          });

        } catch (outfitError) {
          errors.push({
            index: i,
            outfitId: outfitsData[i].outfitId || 'unknown',
            error: outfitError.message
          });
        }
      }

      if (createdOutfits.length === 0 && errors.length > 0) {
        const error = new Error('Failed to create any outfits');
        error.statusCode = 400;
        error.details = errors;
        throw error;
      }

      return {
        success: true,
        message: `Successfully created ${createdOutfits.length} outfits${errors.length > 0 ? ` with ${errors.length} errors` : ''}`,
        data: {
          outfits: createdOutfits,
          ...(errors.length > 0 && { errors })
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to create outfits: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async updateOutfit(outfitId, userId, updateData) {
    try {
      const outfit = await Outfit.findOne({
        where: {
          outfitid: outfitId,
          userid: userId
        }
      });

      if (!outfit) {
        const error = new Error('Outfit not found or you do not have permission to update this outfit');
        error.statusCode = 404;
        throw error;
      }

      const allowedFields = [
        'description', 'score', 'source', 's3url', 'items'
      ];

      const filteredUpdateData = {};
      
      allowedFields.forEach(field => {
        if (updateData.hasOwnProperty(field)) {
          if (field === 's3url') {
            filteredUpdateData.s3url = updateData.s3Url;
          } else if (field === 'items' && Array.isArray(updateData[field])) {
            filteredUpdateData[field] = JSON.stringify(updateData[field]);
          } else {
            filteredUpdateData[field] = updateData[field];
          }
        }
      });

      filteredUpdateData.updatedatetime = new Date();

      await outfit.update(filteredUpdateData);

      const updatedOutfit = outfit.toJSON();
      return {
        success: true,
        message: 'Outfit updated successfully',
        data: {
          outfitId: updatedOutfit.outfitid,
          userId: updatedOutfit.userid,
          description: updatedOutfit.description,
          score: updatedOutfit.score,
          source: updatedOutfit.source,
          s3Url: updatedOutfit.s3url,
          createDateTime: updatedOutfit.createdatetime,
          updateDateTime: updatedOutfit.updatedatetime,
          items: this.parseJsonSafely(updatedOutfit.items),
          color: updatedOutfit.color,
          season: updatedOutfit.season,
          style: updatedOutfit.style || [],
          occassion: updatedOutfit.occassion || []
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to update outfit: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async deleteOutfit(outfitId, userId) {
    try {
      const outfit = await Outfit.findOne({
        where: {
          outfitid: outfitId,
          userid: userId
        }
      });

      if (!outfit) {
        const error = new Error('Outfit not found or you do not have permission to delete this outfit');
        error.statusCode = 404;
        throw error;
      }

      await outfit.destroy();

      return {
        success: true,
        message: 'Outfit deleted successfully',
        data: {
          outfitId: outfitId,
          status: 'deleted'
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to delete outfit: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async healthCheck() {
    try {
      await Outfit.findOne({ limit: 1 });
      return {
        service: this.serviceName,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: 'connected'
      };
    } catch (error) {
      return {
        service: this.serviceName,
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error.message
      };
    }
  }
}

module.exports = OutfitService;

/***/ }),

/***/ 96:
/***/ ((module) => {

"use strict";
module.exports = require("morgan");

/***/ }),

/***/ 124:
/***/ ((module) => {

"use strict";
module.exports = require("winston");

/***/ }),

/***/ 154:
/***/ ((module) => {

"use strict";
module.exports = require("google-auth-library");

/***/ }),

/***/ 170:
/***/ ((module) => {

class BaseService {
  constructor(name) {
    this.serviceName = name;
  }

  async healthCheck() {
    return {
      service: this.serviceName,
      status: 'healthy',
      timestamp: new Date().toISOString()
    };
  }


}

module.exports = BaseService;

/***/ }),

/***/ 200:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const BaseService = __webpack_require__(170);
const Item = __webpack_require__(257);
const { v4: uuidv4 } = __webpack_require__(903);

class ItemService extends BaseService {
  constructor() {
    super('ItemService');
  }

  async deleteItem(itemId, userId) {
    try {
      const item = await Item.findOne({
        where: {
          itemid: itemId,
          userid: userId
        }
      });

      if (!item) {
        const error = new Error('Item not found or you do not have permission to delete this item');
        error.statusCode = 404;
        throw error;
      }

      await item.destroy();

      return {
        success: true,
        message: 'Item deleted successfully',
        data: {
          itemid: itemId,
          userid: userId,
          deletedAt: new Date().toISOString()
        }
      };
    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to delete item: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async getItemById(itemId, userId) {
    try {
      const item = await Item.findOne({
        where: {
          itemid: itemId,
          userid: userId
        }
      });

      if (!item) {
        const error = new Error('Item not found');
        error.statusCode = 404;
        throw error;
      }

      const itemData = item.toJSON();
      
      if (itemData.secondarycolors && typeof itemData.secondarycolors === 'string') {
        try {
          itemData.secondarycolors = JSON.parse(itemData.secondarycolors);
        } catch (e) {
          itemData.secondarycolors = itemData.secondarycolors.split(',').map(color => color.trim());
        }
      }

      return {
        success: true,
        message: 'Item retrieved successfully',
        data: {
          itemId: itemData.itemid,
          userId: itemData.userid,
          category: itemData.category,
          subCategory: itemData.subcategory,
          detailedCategory: itemData.detailedcategory,
          description: itemData.description,
          pattern: itemData.pattern,
          material: itemData.material,
          fit: itemData.fit,
          primaryColor: itemData.primarycolor,
          secondaryColors: itemData.secondarycolors,
          size: itemData.size,
          brand: itemData.brand,
          style: itemData.style,
          occassion: itemData.occassion,
          season: itemData.season,
          price: itemData.price,
          lastWornDate: itemData.lastworndate,
          wearCount: itemData.wearcount,
          notes: itemData.notes,
          ethnicity: itemData.ethnicity,
          s3Url: itemData.s3url,
          createDateTime: itemData.createdatetime,
          updateDateTime: itemData.updatedatetime
        }
      };
    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to retrieve item: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async getAllItemsByUser(userId) {
    try {
      const items = await Item.findAll({
        where: {
          userid: userId
        },
        order: [['createdatetime', 'DESC']]
      });

      return {
        success: true,
        message: 'Items retrieved successfully',
        items: items.map(item => {
          const itemData = item.toJSON();
          
          // Handle secondarycolors JSON parsing
          if (itemData.secondarycolors && typeof itemData.secondarycolors === 'string') {
            try {
              itemData.secondarycolors = JSON.parse(itemData.secondarycolors);
            } catch (e) {
              itemData.secondarycolors = itemData.secondarycolors.split(',').map(color => color.trim());
            }
          }
          
          // Handle style array with error handling
          try {
            if (!Array.isArray(itemData.style)) {
              itemData.style = itemData.style ? [itemData.style] : [];
            }
          } catch (e) {
            console.error('Error processing style for item:', itemData.itemid, 'Raw value:', itemData.style, 'Error:', e.message);
            itemData.style = [];
          }
          
          // Handle occassion array with error handling
          try {
            if (!Array.isArray(itemData.occassion)) {
              itemData.occassion = itemData.occassion ? [itemData.occassion] : [];
            }
          } catch (e) {
            console.error('Error processing occassion for item:', itemData.itemid, 'Raw value:', itemData.occassion, 'Error:', e.message);
            itemData.occassion = [];
          }
          
          // Handle notes array with error handling
          try {
            if (!Array.isArray(itemData.notes)) {
              itemData.notes = itemData.notes ? [itemData.notes] : [];
            }
          } catch (e) {
            console.error('Error processing notes for item:', itemData.itemid, 'Raw value:', itemData.notes, 'Error:', e.message);
            itemData.notes = [];
          }
          
          return {
            itemId: itemData.itemid,
            userId: itemData.userid,
            category: itemData.category,
            subCategory: itemData.subcategory,
            detailedCategory: itemData.detailedcategory,
            description: itemData.description,
            pattern: itemData.pattern,
            material: itemData.material,
            fit: itemData.fit,
            primaryColor: itemData.primarycolor,
            secondaryColors: itemData.secondarycolors,
            size: itemData.size,
            brand: itemData.brand,
            style: itemData.style,
            occassion: itemData.occassion,
            season: itemData.season,
            price: itemData.price,
            lastWornDate: itemData.lastworndate,
            wearCount: itemData.wearcount,
            notes: itemData.notes,
            ethnicity: itemData.ethnicity,
            s3Url: itemData.s3url,
            createDateTime: itemData.createdatetime,
            updateDateTime: itemData.updatedatetime
          };
        })
      };
    } catch (error) {
      const serviceError = new Error(`Failed to retrieve items: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async updateItem(itemId, userId, updateData) {
    try {
      const item = await Item.findOne({
        where: {
          itemid: itemId,
          userid: userId
        }
      });

      if (!item) {
        const error = new Error('Item not found or you do not have permission to update this item');
        error.statusCode = 404;
        throw error;
      }

      const allowedFields = [
        'category', 'subcategory', 'detailedcategory', 'description', 
        'pattern', 'material', 'fit', 'primarycolor', 'secondarycolors',
        'size', 'brand', 'style', 'occassion', 'season', 'ethnicity', 's3url',
        'price', 'lastworndate', 'wearcount', 'notes'
      ];

      const filteredUpdateData = {};
      
      allowedFields.forEach(field => {
        if (updateData.hasOwnProperty(field)) {
          filteredUpdateData[field] = updateData[field];
        }
      });

      if (filteredUpdateData.secondarycolors && Array.isArray(filteredUpdateData.secondarycolors)) {
        filteredUpdateData.secondarycolors = JSON.stringify(filteredUpdateData.secondarycolors);
      }

      filteredUpdateData.updatedatetime = new Date();

      await item.update(filteredUpdateData);

      const updatedItem = item.toJSON();
      if (updatedItem.secondarycolors && typeof updatedItem.secondarycolors === 'string') {
        try {
          updatedItem.secondarycolors = JSON.parse(updatedItem.secondarycolors);
        } catch (e) {
          updatedItem.secondarycolors = updatedItem.secondarycolors.split(',').map(color => color.trim());
        }
      }

      return {
        success: true,
        message: 'Item updated successfully',
        data: {
          itemId: updatedItem.itemid,
          userId: updatedItem.userid,
          category: updatedItem.category,
          subCategory: updatedItem.subcategory,
          detailedCategory: updatedItem.detailedcategory,
          description: updatedItem.description,
          pattern: updatedItem.pattern,
          material: updatedItem.material,
          fit: updatedItem.fit,
          primaryColor: updatedItem.primarycolor,
          secondaryColors: updatedItem.secondarycolors,
          size: updatedItem.size,
          brand: updatedItem.brand,
          style: updatedItem.style,
          occassion: updatedItem.occassion,
          season: updatedItem.season,
          price: updatedItem.price,
          lastWornDate: updatedItem.lastworndate,
          wearCount: updatedItem.wearcount,
          notes: updatedItem.notes,
          ethnicity: updatedItem.ethnicity,
          s3Url: updatedItem.s3url,
          createDateTime: updatedItem.createdatetime,
          updateDateTime: updatedItem.updatedatetime
        }
      };
    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to update item: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async createMultipleItems(userId, itemsData) {
    try {
      if (!Array.isArray(itemsData) || itemsData.length === 0) {
        const error = new Error('Items array is required and must not be empty');
        error.statusCode = 400;
        throw error;
      }

      const createdItems = [];
      const errors = [];
      const currentDateTime = new Date();

      for (let i = 0; i < itemsData.length; i++) {
        try {
          const itemData = itemsData[i];
          
          if (!itemData.itemId) {
            itemData.itemId = uuidv4();
          }

          const processedItemData = {
            itemid: itemData.itemId,
            userid: userId,
            category: itemData.category,
            subcategory: itemData.subCategory,
            detailedcategory: itemData.detailedCategory,
            description: itemData.description,
            pattern: itemData.pattern,
            material: itemData.material,
            fit: itemData.fit,
            primarycolor: itemData.primaryColor,
            secondarycolors: Array.isArray(itemData.secondaryColors) 
              ? JSON.stringify(itemData.secondaryColors) 
              : itemData.secondaryColors,
            size: itemData.size,
            brand: itemData.brand,
            style: itemData.style,
            occassion: itemData.occassion,
            weather: itemData.weather,
            ethnicity: itemData.ethnicity,
            s3url: itemData.s3Url,
            createdatetime: currentDateTime,
            updatedatetime: currentDateTime
          };

          const existingItem = await Item.findOne({
            where: {
              itemid: processedItemData.itemid,
              userid: userId
            }
          });

          if (existingItem) {
            errors.push({
              index: i,
              itemId: processedItemData.itemid,
              error: 'Item with this ID already exists'
            });
            continue;
          }

          const newItem = await Item.create(processedItemData);
          
          const itemResult = newItem.toJSON();
          if (itemResult.secondarycolors && typeof itemResult.secondarycolors === 'string') {
            try {
              itemResult.secondarycolors = JSON.parse(itemResult.secondarycolors);
            } catch (e) {
              itemResult.secondarycolors = itemResult.secondarycolors.split(',').map(color => color.trim());
            }
          }

          createdItems.push({
            itemId: itemResult.itemid,
            userId: itemResult.userid,
            category: itemResult.category,
            subCategory: itemResult.subcategory,
            detailedCategory: itemResult.detailedcategory,
            description: itemResult.description,
            pattern: itemResult.pattern,
            material: itemResult.material,
            fit: itemResult.fit,
            primaryColor: itemResult.primarycolor,
            secondaryColors: itemResult.secondarycolors,
            size: itemResult.size,
            brand: itemResult.brand,
            style: itemResult.style,
            occassion: itemResult.occassion,
            weather: itemResult.weather,
            ethnicity: itemResult.ethnicity,
            s3Url: itemResult.s3url,
            createDateTime: itemResult.createdatetime,
            updateDateTime: itemResult.updatedatetime
          });

        } catch (itemError) {
          errors.push({
            index: i,
            itemId: itemsData[i].itemId || 'unknown',
            error: itemError.message
          });
        }
      }

      if (createdItems.length === 0 && errors.length > 0) {
        const error = new Error('Failed to create any items');
        error.statusCode = 400;
        error.details = errors;
        throw error;
      }

      return {
        success: true,
        message: `Successfully created ${createdItems.length} items${errors.length > 0 ? ` with ${errors.length} errors` : ''}`,
        data: {
          items: createdItems,
          ...(errors.length > 0 && { errors })
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to create items: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async createSingleItem(userId, itemId, itemData) {
    try {
      // Check if item already exists
      const existingItem = await Item.findOne({
        where: {
          itemid: itemId,
          userid: userId
        }
      });

      if (existingItem) {
        const error = new Error('Item with this ID already exists');
        error.statusCode = 409;
        throw error;
      }

      const currentDateTime = new Date();

      const processedItemData = {
        itemid: itemId,
        userid: userId,
        category: itemData.category,
        subcategory: itemData.subCategory,
        detailedcategory: itemData.detailedCategory,
        description: itemData.description,
        pattern: itemData.pattern,
        material: itemData.material,
        fit: itemData.fit,
        primarycolor: itemData.primaryColor,
        secondarycolors: Array.isArray(itemData.secondaryColors) 
          ? JSON.stringify(itemData.secondaryColors) 
          : itemData.secondaryColors,
        size: itemData.size,
        brand: itemData.brand,
        style: itemData.style,
        occassion: itemData.occassion,
        season: itemData.season,
        price: itemData.price,
        lastworndate: itemData.lastWornDate,
        wearcount: itemData.wearCount || 0,
        notes: itemData.notes,
        ethnicity: itemData.ethnicity,
        s3url: itemData.s3Url,
        createdatetime: currentDateTime,
        updatedatetime: currentDateTime
      };

      const newItem = await Item.create(processedItemData);
      
      const itemResult = newItem.toJSON();
      if (itemResult.secondarycolors && typeof itemResult.secondarycolors === 'string') {
        try {
          itemResult.secondarycolors = JSON.parse(itemResult.secondarycolors);
        } catch (e) {
          itemResult.secondarycolors = itemResult.secondarycolors.split(',').map(color => color.trim());
        }
      }

      return {
        success: true,
        message: 'Item created successfully',
        data: {
          itemId: itemResult.itemid,
          userId: itemResult.userid,
          category: itemResult.category,
          subCategory: itemResult.subcategory,
          detailedCategory: itemResult.detailedcategory,
          description: itemResult.description,
          pattern: itemResult.pattern,
          material: itemResult.material,
          fit: itemResult.fit,
          primaryColor: itemResult.primarycolor,
          secondaryColors: itemResult.secondarycolors,
          size: itemResult.size,
          brand: itemResult.brand,
          style: itemResult.style,
          occassion: itemResult.occassion,
          season: itemResult.season,
          price: itemResult.price,
          lastWornDate: itemResult.lastworndate,
          wearCount: itemResult.wearcount,
          notes: itemResult.notes,
          ethnicity: itemResult.ethnicity,
          s3Url: itemResult.s3url,
          createDateTime: itemResult.createdatetime,
          updateDateTime: itemResult.updatedatetime
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to create item: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async healthCheck() {
    try {
      await Item.findOne({ limit: 1 });
      return {
        service: this.serviceName,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: 'connected'
      };
    } catch (error) {
      return {
        service: this.serviceName,
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error.message
      };
    }
  }
}

module.exports = ItemService;

/***/ }),

/***/ 233:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { aiService } = __webpack_require__(582);

class AIController {
  async analyzeImage(req, res, next) {
    try {
      const result = await aiService.analyzeImage('dummy-image-data');
      
      res.status(200).json({
        success: true,
        message: 'Image analyzed successfully',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async generateOutfits(req, res, next) {
    try {
      const result = await aiService.generateOutfitRecommendations({style: 'casual', size: 'M'}, 'casual');
      
      res.status(200).json({
        success: true,
        message: 'Outfit recommendations generated successfully',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async getTrends(req, res, next) {
    try {
      const result = await aiService.analyzeTrends('30d');
      
      res.status(200).json({
        success: true,
        message: 'Trends analyzed successfully',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async personalize(req, res, next) {
    try {
      const result = await aiService.personalizeRecommendations('dummy-user-123', {style: 'modern'}, []);
      
      res.status(200).json({
        success: true,
        message: 'Personalized recommendations generated successfully',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async getStyleMatch(req, res, next) {
    try {
      const mockMatches = {
        message: 'Hello from style-match endpoint',
        dummyData: true
      };
      
      res.status(200).json({
        success: true,
        message: 'Style matches retrieved successfully',
        data: mockMatches
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AIController();

/***/ }),

/***/ 236:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const BaseService = __webpack_require__(170);
const { User, UserPreferences } = __webpack_require__(760);
const UserPreferencesService = __webpack_require__(334);

class UserService extends BaseService {
  constructor() {
    super('UserService');
    this.userPreferencesService = new UserPreferencesService();
  }

  async getAllUsers() {
    try {
      const users = await User.findAll({
        order: [['createdatetime', 'DESC']],
        attributes: [
          'userid',
          'username', 
          'preferredname',
          'email',
          'gender',
          'city',
          'preference1',
          'preference2', 
          'preference3',
          'preference4',
          'preference5',
          'bodytype',
          'ethnicity',
          'height',
          'complexion',
          'dob',
          'skintone',
          'undertone',
          'topsize',
          'dresssize',
          'bottomsize',
          'createdatetime',
          'updatedatetime',
          's3url',
          'credits'
        ]
      });

      const formattedUsers = users.map(user => {
        const userData = user.toJSON();
        return {
          userId: userData.userid,
          userName: userData.username,
          preferredName: userData.preferredname,
          email: userData.email,
          gender: userData.gender,
          city: userData.city,
          preference1: userData.preference1,
          preference2: userData.preference2,
          preference3: userData.preference3,
          preference4: userData.preference4,
          preference5: userData.preference5,
          bodyType: userData.bodytype,
          ethnicity: userData.ethnicity,
          height: userData.height,
          complexion: userData.complexion,
          dob: userData.dob,
          skintone: userData.skintone,
          undertone: userData.undertone,
          topSize: userData.topsize,
          dressSize: userData.dresssize,
          bottomSize: userData.bottomsize,
          createDateTime: userData.createdatetime,
          updateDateTime: userData.updatedatetime,
          s3Url: userData.s3url,
          credits: userData.credits || 0
        };
      });

      return {
        success: true,
        message: 'Users retrieved successfully',
        data: formattedUsers
      };

    } catch (error) {
      const serviceError = new Error(`Failed to retrieve users: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async checkUserExists(userId) {
    try {
      const user = await User.findOne({
        where: { userid: userId },
        attributes: ['userid']
      });

      return {
        exists: !!user,
        userId: userId
      };

    } catch (error) {
      const serviceError = new Error(`Failed to check user existence: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async getUserById(userId) {
    try {
      const user = await User.findOne({
        where: { userid: userId },
        attributes: [
          'userid',
          'username', 
          'preferredname',
          'email',
          'gender',
          'city',
          'preference1',
          'preference2', 
          'preference3',
          'preference4',
          'preference5',
          'bodytype',
          'ethnicity',
          'height',
          'complexion',
          'dob',
          'skintone',
          'undertone',
          'topsize',
          'dresssize',
          'bottomsize',
          'createdatetime',
          'updatedatetime',
          's3url',
          'credits'
        ]
      });

      if (!user) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }

      const userData = user.toJSON();
      
      let preferences = null;
      try {
        const preferencesResult = await this.userPreferencesService.getUserPreferences(userId);
        preferences = preferencesResult.data;
      } catch (error) {
        console.warn(`Failed to fetch preferences for user ${userId}:`, error.message);
      }
      
      return {
        success: true,
        message: 'User retrieved successfully',
        data: {
          userId: userData.userid,
          userName: userData.username,
          preferredName: userData.preferredname,
          email: userData.email,
          gender: userData.gender,
          city: userData.city,
          preference1: userData.preference1,
          preference2: userData.preference2,
          preference3: userData.preference3,
          preference4: userData.preference4,
          preference5: userData.preference5,
          bodyType: userData.bodytype,
          ethnicity: userData.ethnicity,
          height: userData.height,
          complexion: userData.complexion,
          dob: userData.dob,
          skintone: userData.skintone,
          undertone: userData.undertone,
          topSize: userData.topsize,
          dressSize: userData.dresssize,
          bottomSize: userData.bottomsize,
          createDateTime: userData.createdatetime,
          updateDateTime: userData.updatedatetime,
          s3Url: userData.s3url,
          credits: userData.credits || 0,
          preferences: preferences
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      const serviceError = new Error(`Failed to retrieve user: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async createUser(userId, userData) {
    try {
      const existingUser = await User.findOne({
        where: { userid: userId }
      });

      if (existingUser) {
        const error = new Error('User already exists');
        error.statusCode = 409;
        throw error;
      }

      const currentDateTime = new Date();
      const processedUserData = {
        userid: userId,
        username: userData.userName,
        preferredname: userData.preferredName,
        email: userData.email,
        gender: userData.gender,
        city: userData.city,
        preference1: userData.preference1,
        preference2: userData.preference2,
        preference3: userData.preference3,
        preference4: userData.preference4,
        preference5: userData.preference5,
        bodytype: userData.bodyType,
        ethnicity: userData.ethnicity,
        height: userData.height,
        complexion: userData.complexion,
        dob: userData.dob,
        skintone: userData.skintone,
        undertone: userData.undertone,
        topsize: userData.topSize,
        dresssize: userData.dressSize,
        bottomsize: userData.bottomSize,
        s3url: userData.s3Url,
        createdatetime: currentDateTime,
        updatedatetime: currentDateTime,
        credits: userData.credits || 0
      };

      const newUser = await User.create(processedUserData);
      const createdUserData = newUser.toJSON();

      let preferences = null;
      if (userData.preferences) {
        try {
          const preferencesResult = await this.userPreferencesService.updateUserPreferences(userId, userData.preferences);
          preferences = preferencesResult.data;
        } catch (error) {
          console.warn(`Failed to create preferences for user ${userId}:`, error.message);
        }
      }

      return {
        success: true,
        message: 'User created successfully',
        data: {
          userId: createdUserData.userid,
          userName: createdUserData.username,
          preferredName: createdUserData.preferredname,
          email: createdUserData.email,
          gender: createdUserData.gender,
          city: createdUserData.city,
          preference1: createdUserData.preference1,
          preference2: createdUserData.preference2,
          preference3: createdUserData.preference3,
          preference4: createdUserData.preference4,
          preference5: createdUserData.preference5,
          bodyType: createdUserData.bodytype,
          ethnicity: createdUserData.ethnicity,
          height: createdUserData.height,
          complexion: createdUserData.complexion,
          dob: createdUserData.dob,
          skintone: createdUserData.skintone,
          undertone: createdUserData.undertone,
          topSize: createdUserData.topsize,
          dressSize: createdUserData.dresssize,
          bottomSize: createdUserData.bottomsize,
          createDateTime: createdUserData.createdatetime,
          updateDateTime: createdUserData.updatedatetime,
          s3Url: createdUserData.s3url,
          credits: createdUserData.credits || 0,
          preferences: preferences
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      const serviceError = new Error(`Failed to create user: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async updateUser(userId, userData) {
    try {
      const user = await User.findOne({
        where: { userid: userId }
      });

      if (!user) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }

      const allowedFields = [
        'username', 'preferredname', 'email', 'gender', 'city',
        'preference1', 'preference2', 'preference3', 'preference4', 'preference5',
        'bodytype', 'ethnicity', 'height', 'complexion', 'dob', 'skintone', 
        'undertone', 'topsize', 'dresssize', 'bottomsize', 's3url'
      ];

      const updateData = {};
      if (userData.userName) updateData.username = userData.userName;
      if (userData.preferredName) updateData.preferredname = userData.preferredName;
      if (userData.email) updateData.email = userData.email;
      if (userData.gender) updateData.gender = userData.gender;
      if (userData.city) updateData.city = userData.city;
      if (userData.preference1) updateData.preference1 = userData.preference1;
      if (userData.preference2) updateData.preference2 = userData.preference2;
      if (userData.preference3) updateData.preference3 = userData.preference3;
      if (userData.preference4) updateData.preference4 = userData.preference4;
      if (userData.preference5) updateData.preference5 = userData.preference5;
      if (userData.bodyType) updateData.bodytype = userData.bodyType;
      if (userData.ethnicity) updateData.ethnicity = userData.ethnicity;
      if (userData.height) updateData.height = userData.height;
      if (userData.complexion) updateData.complexion = userData.complexion;
      if (userData.dob) updateData.dob = userData.dob;
      if (userData.skintone) updateData.skintone = userData.skintone;
      if (userData.undertone) updateData.undertone = userData.undertone;
      if (userData.topSize) updateData.topsize = userData.topSize;
      if (userData.dressSize) updateData.dresssize = userData.dressSize;
      if (userData.bottomSize) updateData.bottomsize = userData.bottomSize;
      if (userData.s3Url) updateData.s3url = userData.s3Url;
      if (userData.credits !== undefined) updateData.credits = userData.credits;

      updateData.updatedatetime = new Date();

      await user.update(updateData);
      const updatedUserData = user.toJSON();

      if (userData.preferences) {
        try {
          await this.userPreferencesService.updateUserPreferences(userId, userData.preferences);
        } catch (error) {
          console.warn(`Failed to update preferences for user ${userId}:`, error.message);
        }
      }

      let preferences = null;
      try {
        const preferencesResult = await this.userPreferencesService.getUserPreferences(userId);
        preferences = preferencesResult.data;
      } catch (error) {
        console.warn(`Failed to fetch preferences for user ${userId}:`, error.message);
      }

      return {
        success: true,
        message: 'User updated successfully',
        data: {
          userId: updatedUserData.userid,
          userName: updatedUserData.username,
          preferredName: updatedUserData.preferredname,
          email: updatedUserData.email,
          gender: updatedUserData.gender,
          city: updatedUserData.city,
          preference1: updatedUserData.preference1,
          preference2: updatedUserData.preference2,
          preference3: updatedUserData.preference3,
          preference4: updatedUserData.preference4,
          preference5: updatedUserData.preference5,
          bodyType: updatedUserData.bodytype,
          ethnicity: updatedUserData.ethnicity,
          height: updatedUserData.height,
          complexion: updatedUserData.complexion,
          dob: updatedUserData.dob,
          skintone: updatedUserData.skintone,
          undertone: updatedUserData.undertone,
          topSize: updatedUserData.topsize,
          dressSize: updatedUserData.dresssize,
          bottomSize: updatedUserData.bottomsize,
          createDateTime: updatedUserData.createdatetime,
          updateDateTime: updatedUserData.updatedatetime,
          s3Url: updatedUserData.s3url,
          credits: updatedUserData.credits || 0,
          preferences: preferences
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      const serviceError = new Error(`Failed to update user: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async deleteUser(userId) {
    try {
      const user = await User.findOne({
        where: { userid: userId }
      });

      if (!user) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }

      try {
        await this.userPreferencesService.deleteUserPreferences(userId);
      } catch (error) {
        console.warn(`Failed to delete user preferences for user ${userId}:`, error.message);
      }

      try {
        const [results] = await User.sequelize.query(
          'DELETE FROM preferences WHERE userid = :userId',
          {
            replacements: { userId: userId },
            type: User.sequelize.QueryTypes.DELETE
          }
        );
        console.log(`Deleted ${results} records from legacy preferences table for user ${userId}`);
      } catch (error) {
        console.warn(`Failed to delete legacy preferences for user ${userId}:`, error.message);
      }

      await user.destroy();

      return {
        success: true,
        message: 'User deleted successfully',
        data: {
          userId: userId,
          deletedAt: new Date().toISOString()
        }
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      const serviceError = new Error(`Failed to delete user: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async healthCheck() {
    try {
      await User.findOne({ limit: 1 });
      return {
        service: this.serviceName,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: 'connected'
      };
    } catch (error) {
      return {
        service: this.serviceName,
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error.message
      };
    }
  }
}

module.exports = UserService;

/***/ }),

/***/ 252:
/***/ ((module) => {

"use strict";
module.exports = require("express");

/***/ }),

/***/ 257:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { DataTypes } = __webpack_require__(31);
const sequelize = __webpack_require__(591);

const Item = sequelize.define('Item', {
  itemid: {
    type: DataTypes.STRING(100),
    primaryKey: true,
    allowNull: false,
    field: 'itemid'
  },
  userid: {
    type: DataTypes.STRING(40),
    allowNull: false,
    field: 'userid'
  },
  category: {
    type: DataTypes.STRING(60),
    allowNull: false,
    validate: {
      notEmpty: true
    }
  },
  subcategory: {
    type: DataTypes.STRING(60),
    allowNull: true,
    field: 'subcategory'
  },
  detailedcategory: {
    type: DataTypes.STRING(60),
    allowNull: true,
    field: 'detailedcategory'
  },
  description: {
    type: DataTypes.STRING(255),
    allowNull: false,
    validate: {
      notEmpty: true
    }
  },
  pattern: {
    type: DataTypes.STRING(60),
    allowNull: true
  },
  material: {
    type: DataTypes.STRING(60),
    allowNull: true
  },
  fit: {
    type: DataTypes.STRING(60),
    allowNull: true
  },
  primarycolor: {
    type: DataTypes.STRING(40),
    allowNull: false,
    field: 'primarycolor',
    validate: {
      notEmpty: true
    }
  },
  secondarycolors: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'secondarycolors'
  },
  size: {
    type: DataTypes.STRING(40),
    allowNull: true
  },
  brand: {
    type: DataTypes.STRING(40),
    allowNull: true
  },
  style: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const value = this.getDataValue('style');
      if (!value) return [];
      try {
        return JSON.parse(value);
      } catch (e) {
        console.error('Failed to parse style JSON for item:', this.itemid, 'Value:', value, 'Error:', e.message);
        return typeof value === 'string' ? [value] : [];
      }
    },
    set(val) {
      this.setDataValue('style', val ? JSON.stringify(val) : null);
    }
  },
  occassion: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'occassion',
    get() {
      const value = this.getDataValue('occassion');
      if (!value) return [];
      try {
        return JSON.parse(value);
      } catch (e) {
        console.error('Failed to parse occassion JSON for item:', this.itemid, 'Value:', value, 'Error:', e.message);
        return typeof value === 'string' ? [value] : [];
      }
    },
    set(val) {
      this.setDataValue('occassion', val ? JSON.stringify(val) : null);
    }
  },
  season: {
    type: DataTypes.STRING(40),
    allowNull: true
  },
  price: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  lastworndate: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'lastworndate'
  },
  wearcount: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 0
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const value = this.getDataValue('notes');
      if (!value) return [];
      try {
        return JSON.parse(value);
      } catch (e) {
        console.error('Failed to parse notes JSON for item:', this.itemid, 'Value:', value, 'Error:', e.message);
        return typeof value === 'string' ? [value] : [];
      }
    },
    set(val) {
      this.setDataValue('notes', val ? JSON.stringify(val) : null);
    }
  },
  ethnicity: {
    type: DataTypes.STRING(40),
    allowNull: true
  },
  createdatetime: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'createdatetime'
  },
  updatedatetime: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'updatedatetime'
  },
  s3url: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 's3url',
    validate: {
      notEmpty: true,
      isUrl: true
    }
  }
}, {
  tableName: 'item',
  schema: 'public',
  timestamps: false
});

module.exports = Item;

/***/ }),

/***/ 316:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const UserService = __webpack_require__(236);
const UserPreferencesService = __webpack_require__(334);

const userService = new UserService();
const userPreferencesService = new UserPreferencesService();

const UserController = {
  async getAllUsers(req, res, next) {
    try {
      const result = await userService.getAllUsers();
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async checkUserExists(req, res, next) {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await userService.checkUserExists(userId);
      
      if (result.exists) {
        res.status(200).end();
      } else {
        res.status(404).end();
      }
    } catch (error) {
      next(error);
    }
  },

  async getUser(req, res, next) {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await userService.getUserById(userId);
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async createUser(req, res, next) {
    try {
      const { userId } = req.params;
      const userData = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const requiredFields = ['userName', 'email'];
      const missingFields = requiredFields.filter(field => !userData[field]);
      
      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields',
          error: `Required fields: ${missingFields.join(', ')}`
        });
      }

      const result = await userService.createUser(userId, userData);
      
      res.status(201).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async updateUser(req, res, next) {
    try {
      const { userId } = req.params;
      const userData = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!userData || Object.keys(userData).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Update data is required',
          error: 'Request body cannot be empty'
        });
      }

      const result = await userService.updateUser(userId, userData);
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async deleteUser(req, res, next) {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await userService.deleteUser(userId);
      
      res.status(204).json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  },

  async updateUserPreferences(req, res, next) {
    try {
      const { userId } = req.params;
      const preferencesData = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!preferencesData || Object.keys(preferencesData).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Preferences data is required',
          error: 'Request body cannot be empty'
        });
      }

      const result = await userPreferencesService.updateUserPreferences(userId, preferencesData);
      
      res.status(200).json({
        success: true,
        message: 'User preferences updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = UserController;

/***/ }),

/***/ 334:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const BaseService = __webpack_require__(170);
const { UserPreferences, User } = __webpack_require__(760);

class UserPreferencesService extends BaseService {
  constructor() {
    super('UserPreferencesService');
  }

  async updateUserPreferences(userId, preferencesData) {
    try {
      const user = await User.findOne({
        where: { userid: userId }
      });

      if (!user) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }
      const ensureInputArray = (value) => {
        if (value === null || value === undefined) return [];
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') return [value];
        return [];
      };

      const dbData = {
        userid: userId,
        style_types: ensureInputArray(preferencesData.styleTypes),
        preferred_colours: ensureInputArray(preferencesData.preferredColours),
        avoid_colours: ensureInputArray(preferencesData.avoidColours),
        preferred_cultural_styles: ensureInputArray(preferencesData.preferredCulturalStyles),
        avoid_cultural_styles: ensureInputArray(preferencesData.avoidCulturalStyles),
        preferred_patterns: ensureInputArray(preferencesData.preferredPatterns),
        avoid_patterns: ensureInputArray(preferencesData.avoidPatterns),
        preferred_fabrics: ensureInputArray(preferencesData.preferredFabrics),
        avoid_fabrics: ensureInputArray(preferencesData.avoidFabrics),
        fit_preferences: ensureInputArray(preferencesData.fitPreferences),
        footwear_preferences: ensureInputArray(preferencesData.footwearPreferences),
        brand_affinities: ensureInputArray(preferencesData.brandAffinities),
        minbudget: preferencesData.minBudget || null,
        maxbudget: preferencesData.maxBudget || null
      };

      const [preferences, created] = await UserPreferences.upsert(dbData, {
        returning: true
      });

      return {
        success: true,
        message: `User preferences ${created ? 'created' : 'updated'} successfully`,
        data: this.formatPreferencesResponse(preferences)
      };

    } catch (error) {
      if (error.statusCode) {
        throw error;
      }
      
      const serviceError = new Error(`Failed to update preferences: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async getUserPreferences(userId) {
    try {
      const preferences = await UserPreferences.findOne({
        where: { userid: userId }
      });

      if (!preferences) {
        return {
          success: true,
          message: 'No preferences found for user',
          data: null
        };
      }

      return {
        success: true,
        message: 'Preferences retrieved successfully',
        data: this.formatPreferencesResponse(preferences)
      };

    } catch (error) {
      const serviceError = new Error(`Failed to retrieve preferences: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  async deleteUserPreferences(userId) {
    try {
      const result = await UserPreferences.destroy({
        where: { userid: userId }
      });

      return {
        success: true,
        message: 'User preferences deleted successfully',
        data: {
          deletedCount: result,
          userId: userId
        }
      };

    } catch (error) {
      const serviceError = new Error(`Failed to delete preferences: ${error.message}`);
      serviceError.statusCode = 500;
      throw serviceError;
    }
  }

  formatPreferencesResponse(preferences) {
    const preferencesData = preferences.toJSON();
    
    const ensureArray = (value) => {
      if (value === null || value === undefined) return [];
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        if (value.startsWith('{') && value.endsWith('}')) {
          const innerContent = value.slice(1, -1);
          if (innerContent.length === 0) return [];
          return innerContent.split(',').map(item => item.trim());
        }
        return [value];
      }
      return [];
    };
    
    return {
      userId: preferencesData.userid,
      styleTypes: ensureArray(preferencesData.style_types),
      preferredColours: ensureArray(preferencesData.preferred_colours),
      avoidColours: ensureArray(preferencesData.avoid_colours),
      preferredCulturalStyles: ensureArray(preferencesData.preferred_cultural_styles),
      avoidCulturalStyles: ensureArray(preferencesData.avoid_cultural_styles),
      preferredPatterns: ensureArray(preferencesData.preferred_patterns),
      avoidPatterns: ensureArray(preferencesData.avoid_patterns),
      preferredFabrics: ensureArray(preferencesData.preferred_fabrics),
      avoidFabrics: ensureArray(preferencesData.avoid_fabrics),
      fitPreferences: ensureArray(preferencesData.fit_preferences),
      footwearPreferences: ensureArray(preferencesData.footwear_preferences),
      brandAffinities: ensureArray(preferencesData.brand_affinities),
      minBudget: preferencesData.minbudget || null,
      maxBudget: preferencesData.maxbudget || null
    };
  }

  async healthCheck() {
    try {
      await UserPreferences.findOne({ limit: 1 });
      return {
        service: this.serviceName,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: 'connected'
      };
    } catch (error) {
      return {
        service: this.serviceName,
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error.message
      };
    }
  }
}

module.exports = UserPreferencesService;

/***/ }),

/***/ 352:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const ItemService = __webpack_require__(200);

const itemService = new ItemService();

const ItemController = {
  async deleteItem(req, res, next) {
    try {
      const { itemId, userId } = req.params;

      if (!itemId) {
        return res.status(400).json({
          success: false,
          message: 'Item ID is required',
          error: 'Missing required parameter: itemId'
        });
      }

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await itemService.deleteItem(itemId, userId);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getItem(req, res, next) {
    try {
      const { itemId, userId } = req.params;

      if (!itemId) {
        return res.status(400).json({
          success: false,
          message: 'Item ID is required',
          error: 'Missing required parameter: itemId'
        });
      }

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await itemService.getItemById(itemId, userId);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async getAllItems(req, res, next) {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await itemService.getAllItemsByUser(userId);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async updateItem(req, res, next) {
    try {
      const { itemId, userId } = req.params;
      const updateData = req.body;

      if (!itemId) {
        return res.status(400).json({
          success: false,
          message: 'Item ID is required',
          error: 'Missing required parameter: itemId'
        });
      }

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!updateData || Object.keys(updateData).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Update data is required',
          error: 'Request body cannot be empty'
        });
      }

      const result = await itemService.updateItem(itemId, userId, updateData);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },

  async createMultipleItems(req, res, next) {
    try {
      const { userId } = req.params;
      let { items } = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      // Support both formats: {items: [...]} and direct array [...]
      if (!items && Array.isArray(req.body)) {
        items = req.body;
      }

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Items array is required and must not be empty',
          error: 'Request body must contain a non-empty items array or be an array directly'
        });
      }

      const requiredFields = ['category', 'description', 'primaryColor', 's3Url'];
      const validationErrors = [];

      items.forEach((item, index) => {
        const missingFields = requiredFields.filter(field => !item[field]);
        if (missingFields.length > 0) {
          validationErrors.push({
            index,
            itemId: item.itemId || 'unknown',
            missingFields
          });
        }
      });

      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed for some items',
          error: 'Required fields missing',
          details: validationErrors
        });
      }

      const result = await itemService.createMultipleItems(userId, items);

      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },

  async createSingleItem(req, res, next) {
    try {
      const { userId, itemId } = req.params;
      let itemData = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!itemId) {
        return res.status(400).json({
          success: false,
          message: 'Item ID is required',
          error: 'Missing required parameter: itemId'
        });
      }

      // Support both formats: {item: ...} and [{item}]
      if (Array.isArray(req.body)) {
        if (req.body.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'Item data is required',
            error: 'Array cannot be empty'
          });
        }
        if (req.body.length > 1) {
          return res.status(400).json({
            success: false,
            message: 'Only one item allowed',
            error: 'Single item endpoint accepts only one item in array'
          });
        }
        itemData = req.body[0];
      }

      if (!itemData || Object.keys(itemData).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Item data is required',
          error: 'Request body cannot be empty'
        });
      }

      const requiredFields = ['category', 'description', 'primaryColor', 's3Url'];
      const missingFields = requiredFields.filter(field => !itemData[field]);

      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          error: 'Required fields missing',
          details: {
            missingFields
          }
        });
      }

      // Add itemId to the item data
      const itemWithId = { ...itemData, itemId };

      const result = await itemService.createSingleItem(userId, itemId, itemWithId);

      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }
};

module.exports = ItemController;

/***/ }),

/***/ 374:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const winston = __webpack_require__(124);

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'fashion-ai-app' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ],
});

const errorHandler = (err, req, res, next) => {
  logger.error('Unhandled error:', err);
 
  
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation error';
  } else if ((err.name === 'UnauthorizedError')) {
    statusCode = 401;
    message = 'Unauthorized access';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'File too large';
  } else if(err.message === 'myerror'){
    statusCode = 404;
    message = 'my error';
  }
  
  res.status(statusCode).json({
    success: false,
    message: message,
    ...( false && 0)
  });
};

module.exports = errorHandler;

/***/ }),

/***/ 440:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const authController = __webpack_require__(889);
const router = express.Router();

router.post('/authenticate', authController.authenticate);
router.post('/refresh', authController.refreshToken);

module.exports = router;

/***/ }),

/***/ 471:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { DataTypes } = __webpack_require__(31);
const sequelize = __webpack_require__(591);

const UserPreferences = sequelize.define('UserPreferences', {
  userid: {
    type: DataTypes.STRING(50),
    primaryKey: true,
    allowNull: false,
    references: {
      model: 'users',
      key: 'userid'
    }
  },
  style_types: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  preferred_colours: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  avoid_colours: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  preferred_cultural_styles: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  avoid_cultural_styles: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  preferred_patterns: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  avoid_patterns: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  preferred_fabrics: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  avoid_fabrics: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  fit_preferences: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  footwear_preferences: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  brand_affinities: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: false,
    defaultValue: []
  },
  minbudget: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 0
    }
  },
  maxbudget: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 0
    }
  }
}, {
  tableName: 'user_preferences',
  schema: 'public',
  timestamps: false,
  validate: {
    budgetCheck() {
      if (this.minbudget !== null && this.maxbudget !== null && this.minbudget > this.maxbudget) {
        throw new Error('minbudget cannot be greater than maxbudget');
      }
    }
  }
});

module.exports = UserPreferences;

/***/ }),

/***/ 503:
/***/ ((module) => {

const notFound = (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    message: 'The requested endpoint does not exist'
  });
};

module.exports = notFound;

/***/ }),

/***/ 525:
/***/ ((module) => {

"use strict";
module.exports = require("helmet");

/***/ }),

/***/ 543:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const BaseService = __webpack_require__(170);

class AIService extends BaseService {
  constructor() {
    super('AIService');
  }

  async analyzeImage(imageData) {
    return {
      message: 'Hello from AIService - analyzeImage method',
      service: this.serviceName,
      method: 'analyzeImage'
    };
  }

  async generateOutfitRecommendations(userProfile, occasion = 'casual') {
    return {
      message: 'Hello from AIService - generateOutfitRecommendations method',
      service: this.serviceName,
      method: 'generateOutfitRecommendations'
    };
  }

  async analyzeTrends(timeframe = '30d') {
    return {
      message: 'Hello from AIService - analyzeTrends method',
      service: this.serviceName,
      method: 'analyzeTrends'
    };
  }

  async personalizeRecommendations(userId, preferences, history = []) {
    return {
      message: 'Hello from AIService - personalizeRecommendations method',
      service: this.serviceName,
      method: 'personalizeRecommendations'
    };
  }
}

module.exports = AIService;

/***/ }),

/***/ 577:
/***/ ((module) => {

"use strict";
module.exports = require("cors");

/***/ }),

/***/ 578:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const cors = __webpack_require__(577);
const helmet = __webpack_require__(525);
const morgan = __webpack_require__(96);
const winston = __webpack_require__(124);
const errorHandler = __webpack_require__(374);
const notFound = __webpack_require__(503);
const { initializeDatabase } = __webpack_require__(760);

(__webpack_require__(818).config)();

const app = express();
const PORT = process.env.PORT || 3000;
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'fashion-ai-app' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ],
});

app.use(helmet());

app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  }
}));

app.get('/health/services', async (req, res, next) => {
  try {
    const { checkAllServicesHealth } = __webpack_require__(582);
    const serviceHealth = await checkAllServicesHealth();
    res.status(200).json({
      success: true,
      message: 'Service health check completed',
      data: serviceHealth
    });
  } catch (error) {
    next(error);
  }
});

app.use('/api', __webpack_require__(4));

app.use('*', notFound);

app.use(errorHandler);

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

if (true) {
  app.listen(PORT, async () => {
    logger.info(`Fashion AI App server running on port ${PORT}`);
    logger.info(`Environment: ${"production" || 0}`);
    
    try {
      await initializeDatabase();
      logger.info('Database initialized successfully');
    } catch (error) {
      logger.error('Database initialization failed:', error);
    }
  });
}

module.exports = app;

/***/ }),

/***/ 582:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const AuthService = __webpack_require__(607);
const AIService = __webpack_require__(543);
const ItemService = __webpack_require__(200);
const UserService = __webpack_require__(236);

const authService = new AuthService();
const aiService = new AIService();
const itemService = new ItemService();
const userService = new UserService();

const services = {
  auth: authService,
  ai: aiService,
  item: itemService,
  user: userService
};

const checkAllServicesHealth = async () => {
  const healthChecks = {};
  
  for (const [name, service] of Object.entries(services)) {
    try {
      healthChecks[name] = await service.healthCheck();
    } catch (error) {
      healthChecks[name] = {
        service: name,
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
  
  return healthChecks;
};

module.exports = {
  AuthService,
  AIService,
  ItemService,
  UserService,
  authService,
  aiService,
  itemService,
  userService,
  services,
  checkAllServicesHealth
};

/***/ }),

/***/ 591:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

(__webpack_require__(818).config)();
const { Sequelize } = __webpack_require__(31);

const sequelize = new Sequelize(
  process.env.DB_NAME || 'postgres',
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    logging:  false ? 0 : false,
    dialectOptions: {
      ssl: process.env.DB_SSL === 'true' ? {
        require: true,
        rejectUnauthorized: false
      } : false
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  }
);

module.exports = sequelize;

/***/ }),

/***/ 607:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const BaseService = __webpack_require__(170);
const { OAuth2Client } = __webpack_require__(154);
const jwt = __webpack_require__(829);
const { v4: uuidv4 } = __webpack_require__(903);
const { User } = __webpack_require__(760);

class AuthService extends BaseService {
  constructor() {
    super('AuthService');
    this.googleClient = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );
  }

  async exchangeAuthCodeForTokens(authorizationCode, redirectUri = null) {
    try {
      const tokenRequest = { code: authorizationCode };
      if (redirectUri) {
        tokenRequest.redirect_uri = redirectUri;
      }
      
      const { tokens } = await this.googleClient.getToken(tokenRequest);
      return tokens;
    } catch (error) {
      console.log(error);
      throw new Error(`Failed to exchange authorization code: ${error.message}`);
    }
  }

  async getUserInfoFromTokens(tokens) {
    try {
      if (!tokens.id_token) {
        throw new Error('No ID token found in Google tokens');
      }

      const ticket = await this.googleClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      
      const payload = ticket.getPayload();
      
      if (!payload) {
        throw new Error('Invalid Google token payload');
      }

      return {
        googleId: payload.sub,
        name: payload.name,
        email: payload.email,
        picture: payload.picture,
        emailVerified: payload.email_verified
      };
    } catch (error) {
      throw new Error(`Failed to get user info from tokens: ${error.message}`);
    }
  }

  async saveOrUpdateUser(googleUserData, profileData = {}) {
    try {
      const [user, created] = await User.findOrCreate({
        where: { username: googleUserData.googleId },
        defaults: {
          userid: uuidv4(),
          username: googleUserData.googleId,
          preferredname: googleUserData.name,
          email: googleUserData.email || profileData.email || '',
          gender: profileData.gender || null,
          city: profileData.city || null,
          preference1: profileData.preference1 || null,
          preference2: profileData.preference2 || null,
          preference3: profileData.preference3 || null,
          preference4: profileData.preference4 || null,
          preference5: profileData.preference5 || null,
          bodytype: profileData.bodytype || null,
          ethnicity: profileData.ethnicity || null,
          height: profileData.height || null,
          complexion: profileData.complexion || null,
          s3url: profileData.s3url || null,
          createdatetime: new Date(),
          updatedatetime: new Date(),
        }
      });

      if (!created) {
        const updateData = {};
        if (user.preferredname !== googleUserData.name) updateData.preferredname = googleUserData.name;
        if (profileData.email && user.email !== profileData.email) updateData.email = profileData.email;
        if (profileData.gender && user.gender !== profileData.gender) updateData.gender = profileData.gender;
        if (profileData.city && user.city !== profileData.city) updateData.city = profileData.city;
        if (profileData.preference1 && user.preference1 !== profileData.preference1) updateData.preference1 = profileData.preference1;
        if (profileData.preference2 && user.preference2 !== profileData.preference2) updateData.preference2 = profileData.preference2;
        if (profileData.preference3 && user.preference3 !== profileData.preference3) updateData.preference3 = profileData.preference3;
        if (profileData.preference4 && user.preference4 !== profileData.preference4) updateData.preference4 = profileData.preference4;
        if (profileData.preference5 && user.preference5 !== profileData.preference5) updateData.preference5 = profileData.preference5;
        if (profileData.bodytype && user.bodytype !== profileData.bodytype) updateData.bodytype = profileData.bodytype;
        if (profileData.ethnicity && user.ethnicity !== profileData.ethnicity) updateData.ethnicity = profileData.ethnicity;
        if (profileData.height && user.height !== profileData.height) updateData.height = profileData.height;
        if (profileData.complexion && user.complexion !== profileData.complexion) updateData.complexion = profileData.complexion;
        if (profileData.s3url && user.s3url !== profileData.s3url) updateData.s3url = profileData.s3url;
        
        updateData.updatedatetime = new Date();
        
        if (Object.keys(updateData).length > 1) {
          await user.update(updateData);
        }
      }

      return {
        userid: user.userid,
        username: user.username,
        preferredname: user.preferredname,
        email: user.email,
        gender: user.gender,
        city: user.city,
        preference1: user.preference1,
        preference2: user.preference2,
        preference3: user.preference3,
        preference4: user.preference4,
        preference5: user.preference5,
        bodytype: user.bodytype,
        ethnicity: user.ethnicity,
        height: user.height,
        complexion: user.complexion,
        s3url: user.s3url,
        isNewUser: created
      };
    } catch (error) {
      throw new Error(`Failed to save user to database: ${error.message}`);
    }
  }


  async createJwtToken(userData) {
    try {
      const payload = {
        userid: userData.userid,
        username: userData.username,
        preferredname: userData.preferredname,
        provider: 'google'
      };

      const accessToken = jwt.sign(
        payload,
        process.env.JWT_SECRET,
        { 
          expiresIn: process.env.JWT_EXPIRY || '30m',
          issuer: 'fashion-ai-app'
        }
      );

      const refreshToken = jwt.sign(
        { userid: userData.userid, username: userData.username },
        process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET,
        { 
          expiresIn: process.env.REFRESH_TOKEN_EXPIRY || '30d',
          issuer: 'fashion-ai-app'
        }
      );

      return {
        accessToken,
        refreshToken,
        expiresIn: process.env.JWT_EXPIRY || '30m'
      };
    } catch (error) {
      throw new Error(`JWT token creation failed: ${error.message}`);
    }
  }

  async authenticate(authorizationCode, redirectUri = null, profileData = {}) {
    try {
      const googleTokens = await this.exchangeAuthCodeForTokens(authorizationCode, redirectUri);
      const googleUserData = await this.getUserInfoFromTokens(googleTokens);
      const dbUser = await this.saveOrUpdateUser(googleUserData, profileData);
      const jwtTokens = await this.createJwtToken({
        userid: dbUser.userid,
        username: dbUser.username,
        preferredname: dbUser.preferredname
      });

      return {
        success: true,
        user: {
          userid: dbUser.userid,
          username: dbUser.username,
          preferredname: dbUser.preferredname,
          email: dbUser.email,
          gender: dbUser.gender,
          city: dbUser.city,
          preference1: dbUser.preference1,
          preference2: dbUser.preference2,
          preference3: dbUser.preference3,
          preference4: dbUser.preference4,
          preference5: dbUser.preference5,
          bodytype: dbUser.bodytype,
          ethnicity: dbUser.ethnicity,
          height: dbUser.height,
          complexion: dbUser.complexion,
          s3url: dbUser.s3url,
          provider: 'google',
          isNewUser: dbUser.isNewUser
        },
        tokens: jwtTokens
      };
    } catch (error) {
      throw new Error(`Authentication failed: ${error.message}`);
    }
  }


  async refreshToken(refreshToken) {
    try {
      if (!refreshToken) {
        throw new Error('No refresh token provided');
      }

      const decoded = jwt.verify(
        refreshToken, 
        process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET
      );

      const newTokens = await this.createJwtToken({
        userid: decoded.userid,
        username: decoded.username,
        preferredname: decoded.preferredname || ''
      });

      return {
        success: true,
        tokens: newTokens
      };
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Refresh token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid refresh token');
      } else {
        throw new Error(`Token refresh failed: ${error.message}`);
      }
    }
  }

  async validateToken(accessToken) {
    try {
      if (!accessToken) {
        throw new Error('No access token provided');
      }

      const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);

      const user = await User.findOne({
        where: { userid: decoded.userid }
      });

      if (!user) {
        throw new Error('User not found');
      }

      return {
        user: {
          userid: user.userid,
          username: user.username,
          preferredname: user.preferredname,
          email: user.email
        },
        iat: decoded.iat,
        exp: decoded.exp
      };
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Access token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid access token');
      } else {
        throw new Error(`Token validation failed: ${error.message}`);
      }
    }
  }
}

module.exports = AuthService;

/***/ }),

/***/ 621:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { DataTypes } = __webpack_require__(31);
const sequelize = __webpack_require__(591);

const User = sequelize.define('User', {
  userid: {
    type: DataTypes.STRING(40),
    primaryKey: true,
    allowNull: false,
  },
  username: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  preferredname: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true,
    },
  },
  gender: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  city: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  preference1: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  preference2: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  preference3: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  preference4: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  preference5: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  bodytype: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  ethnicity: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  height: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  complexion: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  dob: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  skintone: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  undertone: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  topsize: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  dresssize: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  bottomsize: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  createdatetime: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    allowNull: true,
  },
  updatedatetime: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    allowNull: true,
  },
  s3url: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  credits: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 0,
  },
}, {
  tableName: 'users',
  timestamps: false,
});

module.exports = User;

/***/ }),

/***/ 641:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { DataTypes } = __webpack_require__(31);
const sequelize = __webpack_require__(591);

const Outfit = sequelize.define('Outfit', {
  outfitid: {
    type: DataTypes.STRING(100),
    primaryKey: true,
    allowNull: false,
    field: 'outfitid'
  },
  userid: {
    type: DataTypes.STRING(40),
    allowNull: false,
    field: 'userid'
  },
  description: {
    type: DataTypes.STRING(255),
    allowNull: false,
    validate: {
      notEmpty: true
    }
  },
  score: {
    type: DataTypes.FLOAT,
    allowNull: true,
    field: 'score'
  },
  source: {
    type: DataTypes.STRING(40),
    allowNull: true,
    field: 'source'
  },
  s3url: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 's3url',
    validate: {
      notEmpty: true,
      isUrl: true
    }
  },
  createdatetime: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'createdatetime'
  },
  updatedatetime: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'updatedatetime'
  },
  items: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'items'
  },
  color: {
    type: DataTypes.STRING(40),
    allowNull: true
  },
  season: {
    type: DataTypes.STRING(40),
    allowNull: true
  },
  style: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: true,
    defaultValue: []
  },
  occassion: {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: true,
    field: 'occassion',
    defaultValue: []
  }
}, {
  tableName: 'outfit',
  schema: 'public',
  timestamps: false
});

module.exports = Outfit;

/***/ }),

/***/ 708:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const OutfitService = __webpack_require__(88);

const outfitService = new OutfitService();

const OutfitController = {
  async getAllOutfits(req, res, next) {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      const result = await outfitService.getAllOutfitsByUser(userId);
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async getOutfit(req, res, next) {
    try {
      const { userId, outfitId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!outfitId) {
        return res.status(400).json({
          success: false,
          message: 'Outfit ID is required',
          error: 'Missing required parameter: outfitId'
        });
      }

      const result = await outfitService.getOutfitById(outfitId, userId);
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async createOutfits(req, res, next) {
    try {
      const { userId } = req.params;
      const { outfits } = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!outfits || !Array.isArray(outfits)) {
        return res.status(400).json({
          success: false,
          message: 'Outfits array is required',
          error: 'Request body must contain an outfits array'
        });
      }

      const requiredFields = ['description', 's3Url'];
      for (let i = 0; i < outfits.length; i++) {
        const missingFields = requiredFields.filter(field => !outfits[i][field]);
        
        if (missingFields.length > 0) {
          return res.status(400).json({
            success: false,
            message: `Missing required fields in outfit ${i}`,
            error: `Required fields: ${missingFields.join(', ')}`
          });
        }
      }

      const result = await outfitService.createMultipleOutfits(userId, outfits);
      
      res.status(201).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async updateOutfit(req, res, next) {
    try {
      const { userId, outfitId } = req.params;
      const outfitData = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!outfitId) {
        return res.status(400).json({
          success: false,
          message: 'Outfit ID is required',
          error: 'Missing required parameter: outfitId'
        });
      }

      if (!outfitData || Object.keys(outfitData).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Update data is required',
          error: 'Request body cannot be empty'
        });
      }

      const result = await outfitService.updateOutfit(outfitId, userId, outfitData);
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  },

  async deleteOutfit(req, res, next) {
    try {
      const { userId, outfitId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'User ID is required',
          error: 'Missing required parameter: userId'
        });
      }

      if (!outfitId) {
        return res.status(400).json({
          success: false,
          message: 'Outfit ID is required',
          error: 'Missing required parameter: outfitId'
        });
      }

      const result = await outfitService.deleteOutfit(outfitId, userId);
      
      res.status(200).json(result.data);
    } catch (error) {
      next(error);
    }
  }
};

module.exports = OutfitController;

/***/ }),

/***/ 760:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const sequelize = __webpack_require__(591);
const User = __webpack_require__(621);
const Item = __webpack_require__(257);
const Outfit = __webpack_require__(641);
const UserPreferences = __webpack_require__(471);

const initializeDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection has been established successfully.');
    
    if (false) // removed by dead control flow
{}
  } catch (error) {
    console.error('Unable to connect to the database:', error);
    throw error;
  }
};

module.exports = {
  sequelize,
  User,
  Item,
  Outfit,
  UserPreferences,
  initializeDatabase
};

/***/ }),

/***/ 792:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const router = express.Router({ mergeParams: true });
const ItemController = __webpack_require__(352);

router.get('/', ItemController.getAllItems);
router.post('/', ItemController.createMultipleItems);
router.post('/:itemId', ItemController.createSingleItem);
router.delete('/:itemId', ItemController.deleteItem);
router.get('/:itemId', ItemController.getItem);
router.put('/:itemId', ItemController.updateItem);

module.exports = router;

/***/ }),

/***/ 818:
/***/ ((module) => {

"use strict";
module.exports = require("dotenv");

/***/ }),

/***/ 829:
/***/ ((module) => {

"use strict";
module.exports = require("jsonwebtoken");

/***/ }),

/***/ 889:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const { authService } = __webpack_require__(582);

class AuthController {
  async authenticate(req, res, next) {
    try {
      const { type } = req.query;
      const { 
        authorizationCode, 
        redirectUri,
        email,
        gender,
        city,
        preference1,
        preference2,
        preference3,
        preference4,
        preference5,
        bodytype,
        ethnicity,
        height,
        complexion,
        s3url
      } = req.body;
      
      if (!type) {
        return res.status(400).json({
          success: false,
          message: 'Authentication type is required'
        });
      }
      
      if (type !== 'google') {
        return res.status(400).json({
          success: false,
          message: 'Currently supporting only Google authentication'
        });
      }
      
      if (!authorizationCode) {
        return res.status(400).json({
          success: false,
          message: 'Authorization code is required'
        });
      }
      
      const userProfileData = {
        email,
        gender,
        city,
        preference1,
        preference2,
        preference3,
        preference4,
        preference5,
        bodytype,
        ethnicity,
        height,
        complexion,
        s3url
      };
      
      const result = await authService.authenticate(authorizationCode, redirectUri, userProfileData);
      
      res.status(200).json({
        success: true,
        message: 'Authentication successful',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req, res, next) {
    try {
      const { refreshToken } = req.body;
      
      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
      }
      
      const result = await authService.refreshToken(refreshToken);
      
      res.status(200).json({
        success: true,
        message: 'Token refreshed successfully',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }


}

module.exports = new AuthController();

/***/ }),

/***/ 903:
/***/ ((module) => {

"use strict";
module.exports = require("uuid");

/***/ }),

/***/ 971:
/***/ ((module, __unused_webpack_exports, __webpack_require__) => {

const express = __webpack_require__(252);
const router = express.Router({ mergeParams: true });
const OutfitController = __webpack_require__(708);
const { requireAuth } = __webpack_require__(78);

router.get('/', requireAuth, OutfitController.getAllOutfits);
router.post('/', requireAuth, OutfitController.createOutfits);
router.get('/:outfitId', requireAuth, OutfitController.getOutfit);
router.put('/:outfitId', requireAuth, OutfitController.updateOutfit);
router.delete('/:outfitId', requireAuth, OutfitController.deleteOutfit);

module.exports = router;

/***/ })

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module is referenced by other modules so it can't be inlined
/******/ 	var __webpack_exports__ = __webpack_require__(578);
/******/ 	module.exports = __webpack_exports__;
/******/ 	
/******/ })()
;