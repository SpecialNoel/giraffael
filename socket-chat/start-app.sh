#!/bin/bash

# Run the server of the application; change NODE_ENV to "production" if in production
NODE_ENV=development node -r dotenv/config ./index.js