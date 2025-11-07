const express = require('express');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const db = new sqlite3.Database(':memory:');

db.serialize(() => {
    db.run(`
        CREATE TABLE notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL UNIQUE,
            content TEXT,
            created DATETIME DEFAULT CURRENT_TIMESTAMP,
            changed DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
});

app.get('/notes', (req, res) => {
    db.all('SELECT * FROM notes ORDER BY created DESC', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (rows.length === 0) {
            return res.status(404).json({ error: 'No notes found' });
        }
        
        res.status(200).json(rows);
    });
});

app.get('/note/:id', (req, res) => {
    const noteId = parseInt(req.params.id);
    
    if (isNaN(noteId)) {
        return res.status(400).json({ error: 'Invalid ID format' });
    }
    
    db.get('SELECT * FROM notes WHERE id = ?', [noteId], (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (!row) {
            return res.status(404).json({ error: 'Note not found' });
        }
        
        res.status(200).json(row);
    });
});

app.get('/note/read/:title', (req, res) => {
    const title = req.params.title;
    
    if (!title || title.trim() === '') {
        return res.status(400).json({ error: 'Title is required' });
    }
    
    db.get('SELECT * FROM notes WHERE title = ?', [title.trim()], (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (!row) {
            return res.status(404).json({ error: 'Note not found' });
        }
        
        res.status(200).json(row);
    });
});

app.post('/note', (req, res) => {
    const { title, content } = req.body;
    
    if (!title || title.trim() === '') {
        return res.status(400).json({ error: 'Title is required' });
    }
    
    const cleanTitle = title.trim();
    const cleanContent = content ? content.trim() : '';
    
    db.run(
        'INSERT INTO notes (title, content) VALUES (?, ?)',
        [cleanTitle, cleanContent],
        function(err) {
            if (err) {
                if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                    return res.status(409).json({ error: 'Note already exists' });
                }
                return res.status(500).json({ error: 'Database error' });
            }
            
            db.get('SELECT * FROM notes WHERE id = ?', [this.lastID], (err, row) => {
                if (err) {
                    return res.status(500).json({ error: 'Database error' });
                }
                
                res.status(201).json(row);
            });
        }
    );
});

app.put('/note/:id', (req, res) => {
    const noteId = parseInt(req.params.id);
    const { title, content } = req.body;
    
    if (isNaN(noteId)) {
        return res.status(400).json({ error: 'Invalid ID format' });
    }
    
    db.get('SELECT id FROM notes WHERE id = ?', [noteId], (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (!row) {
            return res.status(409).json({ error: 'Note not found' });
        }
        
        const updateFields = [];
        const updateValues = [];
        
        if (title !== undefined) {
            updateFields.push('title = ?');
            updateValues.push(title.trim());
        }
        
        if (content !== undefined) {
            updateFields.push('content = ?');
            updateValues.push(content.trim());
        }
        
        if (updateFields.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }
        
        updateFields.push('changed = datetime("now")');
        updateValues.push(noteId);
        
        const sql = `UPDATE notes SET ${updateFields.join(', ')} WHERE id = ?`;
        
        db.run(sql, updateValues, function(err) {
            if (err) {
                if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                    return res.status(409).json({ error: 'Title already exists' });
                }
                return res.status(500).json({ error: 'Database error' });
            }
            
            res.status(204).send();
        });
    });
});

app.delete('/note/:id', (req, res) => {
    const noteId = parseInt(req.params.id);
    
    if (isNaN(noteId)) {
        return res.status(400).json({ error: 'Invalid ID format' });
    }
    
    db.get('SELECT id FROM notes WHERE id = ?', [noteId], (err, row) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (!row) {
            return res.status(409).json({ error: 'Note not found' });
        }
        
        db.run('DELETE FROM notes WHERE id = ?', [noteId], function(err) {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            res.status(204).send();
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});